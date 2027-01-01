import axios from 'axios'
import { useEffect } from 'react'
import { create } from 'zustand'

type Scope = 'rescore' | 'quick_scan' | 'ai_scan' | 'generate_resume'
const key = 'ats.cooldowns'

function restore(): Record<Scope, number> {
  const empty = { rescore: 0, quick_scan: 0, ai_scan: 0, generate_resume: 0 }
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || '{}')
    for (const scope of Object.keys(empty) as Scope[]) {
      if (Number.isSafeInteger(saved[scope]) && saved[scope] > Date.now()) {
        empty[scope] = saved[scope]
      }
    }
  } catch {
    // Private browsing may disable storage.
  }
  return empty
}

const useLimits = create(() => ({ deadlines: restore(), now: Date.now() }))

export class LimitMessageError extends Error {}
export class CooldownError extends Error {}

export function checkRateLimit(error: unknown, scope: Scope) {
  if (!axios.isAxiosError(error)) return
  const response = error.response
  if (response?.data?.code === 'AI_QUOTA_EXCEEDED') {
    const alternative = scope === 'ai_scan' && !isCoolingDown('quick_scan') ? ' Quick Scan is still available.' : ''
    throw new LimitMessageError('Our AI service has reached its usage limit. Please try again later.' + alternative, { cause: error })
  }
  if (response?.status !== 429) return
  const seconds = [response.data?.retry_after, response.headers?.['retry-after']]
    .map(Number).find(value => Number.isSafeInteger(value) && value > 0)
  if (!seconds) {
    throw new LimitMessageError('Too many requests. Please wait a moment and try again.', { cause: error })
  }

  const now = Date.now()
  const deadlines = { ...useLimits.getState().deadlines, [scope]: now + seconds * 1000 }
  useLimits.setState({ deadlines, now })
  try {
    sessionStorage.setItem(key, JSON.stringify(deadlines))
  } catch {
    // In-memory deadlines still apply.
  }
  throw new CooldownError('Please wait before trying again.', { cause: error })
}

export function isCoolingDown(scope: Scope) {
  return useLimits.getState().deadlines[scope] > Date.now()
}

export function useCooldowns() {
  const { deadlines, now } = useLimits()
  const remaining = (scope: Scope) => Math.max(0, Math.ceil((deadlines[scope] - now) / 1000))
  const active = Object.values(deadlines).some(deadline => deadline > now)
  useEffect(() => {
    if (!active) return
    const update = () => {
      const now = Date.now()
      const expired = (Object.keys(deadlines) as Scope[])
        .filter(scope => deadlines[scope] > 0 && deadlines[scope] <= now)
      if (!expired.length) {
        useLimits.setState({ now })
        return
      }
      const remaining = { ...deadlines }
      for (const scope of expired) remaining[scope] = 0
      useLimits.setState({ deadlines: remaining, now })
    }
    update()
    const timer = window.setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [active, deadlines])

  return { rescore: remaining('rescore'), quick: remaining('quick_scan'), ai: remaining('ai_scan'), generate: remaining('generate_resume') }
}
