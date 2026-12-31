import { Info } from 'lucide-react'
import { useAiUsage } from '../store/aiUsageStore'
import { Tooltip } from './ui/Tooltip/Tooltip'
import './AiUsageSummary.scss'

function tokens(count: number, ai = false) {
  return count.toLocaleString('en-US') + (ai ? ' AI ' : ' ') + (count === 1 ? 'token' : 'tokens')
}

function estimate(value: number) {
  return value > 0 && value < 0.0001 ? 'under $0.0001' : 'about $' + value.toFixed(4)
}

export function AiUsageSummary() {
  const { totalTokens, totalCostUsd, lastActivity, persistent, incomplete } = useAiUsage()
  if (!totalTokens) return null

  const lastAction = lastActivity?.type === 'Resume generation'
    ? 'Creating your last resume'
    : 'Your last AI scan'
  const storageNote = persistent
    ? 'Usage is saved in this browser until you clear site data.'
    : 'Usage is only available in this tab.'

  return (
    <section className="ai-usage" aria-label="Your AI usage">
      <div aria-live="polite" aria-atomic="true">
        <p>You’ve used total <strong>{tokens(totalTokens, true)}</strong> (<strong>{estimate(totalCostUsd)} USD</strong>).</p>
        {lastActivity && (
          <p className="ai-usage__last">
            {lastActivity.incomplete && !lastActivity.tokens
              ? 'We couldn’t track your last AI request.'
              : <>{lastAction} used <span>{tokens(lastActivity.tokens)}</span> <span>({estimate(lastActivity.costUsd)}).</span></>}
          </p>
        )}
        {incomplete && <small>Some usage is missing from these totals.</small>}
        {!persistent && <small>Only available in this tab.</small>}
      </div>
      <Tooltip label={`Costs are estimates based on Gemini’s published USD rates. Resume generation includes its automatic rescan. ${storageNote}`}>
        <button type="button" aria-label="How AI usage is calculated"><Info size={16} /></button>
      </Tooltip>
    </section>
  )
}
