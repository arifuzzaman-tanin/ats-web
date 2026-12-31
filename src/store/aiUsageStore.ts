import { create } from 'zustand'
import { z } from 'zod'

const key = 'ats.aiUsage.v1'
const count = z.number().int().nonnegative()
const usageSchema = z.object({
  request_id: z.string().min(1).max(128),
  input_tokens: count,
  output_tokens: count,
  total_tokens: count,
  estimated_cost_usd: z.number().finite().nonnegative(),
  complete: z.boolean().default(true),
}).refine(u => u.input_tokens + u.output_tokens === u.total_tokens)

const activitySchema = z.object({
  type: z.enum(['AI scan', 'Resume generation']),
  tokens: count,
  costUsd: z.number().finite().nonnegative(),
  timestamp: z.string(),
  incomplete: z.boolean(),
})

const totalsSchema = z.object({
  totalTokens: count,
  totalInputTokens: count,
  totalOutputTokens: count,
  totalCostUsd: z.number().finite().nonnegative(),
  lastActivity: activitySchema.nullable(),
  recentIds: z.array(z.string()).max(256),
  incomplete: z.boolean(),
})

type Totals = z.infer<typeof totalsSchema>
type Activity = z.infer<typeof activitySchema>

const empty: Totals = {
  totalTokens: 0, totalInputTokens: 0, totalOutputTokens: 0, totalCostUsd: 0,
  lastActivity: null, recentIds: [], incomplete: false,
}

function readTotals(): Totals | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? totalsSchema.safeParse(JSON.parse(raw)).data ?? empty : empty
  } catch {
    return null
  }
}

const initial = readTotals()
export const useAiUsage = create<Totals & { persistent: boolean }>(() => ({
  ...(initial ?? empty), persistent: initial !== null,
}))

window.addEventListener('storage', event => {
  if (event.key !== key && event.key !== null) return
  const totals = readTotals()
  if (totals) useAiUsage.setState({ ...totals, persistent: true })
})

export function newActivity(type: Activity['type']): Activity {
  return { type, tokens: 0, costUsd: 0, timestamp: new Date().toISOString(), incomplete: false }
}

const addUsd = (a: number, b: number) => Math.round((a + b) * 1e9) / 1e9

// The generation request and its automatic rescan share the same activity.
// Only the new response contributes to the cumulative totals.
export async function recordUsage(activity: Activity, data: unknown) {
  const parsed = usageSchema.safeParse((data as { ai_usage?: unknown } | null)?.ai_usage)
  const usage = parsed.data
  function update() {
    const state = useAiUsage.getState()
    const current = state.persistent ? readTotals() ?? state : state
    if (usage && current.recentIds.includes(usage.request_id)) return

    activity.tokens += usage?.total_tokens ?? 0
    activity.costUsd = addUsd(activity.costUsd, usage?.estimated_cost_usd ?? 0)
    activity.incomplete ||= !usage?.complete
    const totals: Totals = {
      totalTokens: current.totalTokens + (usage?.total_tokens ?? 0),
      totalInputTokens: current.totalInputTokens + (usage?.input_tokens ?? 0),
      totalOutputTokens: current.totalOutputTokens + (usage?.output_tokens ?? 0),
      totalCostUsd: addUsd(current.totalCostUsd, usage?.estimated_cost_usd ?? 0),
      lastActivity: { ...activity },
      incomplete: current.incomplete || activity.incomplete,
      recentIds: usage ? [...current.recentIds.slice(-255), usage.request_id] : current.recentIds,
    }
    try {
      localStorage.setItem(key, JSON.stringify(totals))
      useAiUsage.setState({ ...totals, persistent: true })
    } catch {
      useAiUsage.setState({ ...totals, persistent: false })
    }
  }

  // Serialize read-modify-write across tabs where Web Locks are available.
  if (navigator.locks) {
    try {
      await navigator.locks.request(key, update)
      return
    } catch {
      // Storage-restricted contexts can also deny locks.
    }
  }
  update()
}
