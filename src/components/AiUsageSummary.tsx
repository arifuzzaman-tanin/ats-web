import { History, Info, Sparkles } from 'lucide-react'
import { useAiUsage } from '../store/aiUsageStore'
import { Tooltip } from './ui/Tooltip/Tooltip'
import './AiUsageSummary.scss'

function UsageDetails({ count, cost }: { count: number, cost: number }) {
  const estimate = cost > 0 && cost < 0.0001 ? '<$0.0001' : '≈$' + cost.toFixed(4)
  return (
    <>
      <span><strong>{count.toLocaleString('en-US')}</strong> {count === 1 ? 'token' : 'tokens'}</span>
      <strong className="ai-usage__cost">{estimate}</strong>
    </>
  )
}

const showAiUsage = false

export function AiUsageSummary({ visible = showAiUsage }: { visible?: boolean }) {
  const { totalTokens, totalCostUsd, lastActivity, persistent, incomplete } = useAiUsage()
  if (!visible || !totalTokens) return null

  const lastAction = lastActivity?.type === 'Resume generation'
    ? 'Last resume'
    : 'Last scan'
  const storageNote = persistent
    ? 'Usage is saved in this browser until you clear site data.'
    : 'Usage is saved only in this tab.'

  return (
    <section className="ai-usage" aria-label="Your AI usage">
      <div className="ai-usage__rows" aria-live="polite" aria-atomic="true">
        <p>
          <span><Sparkles size={15} aria-hidden="true" />Total AI usage</span>
          <UsageDetails count={totalTokens} cost={totalCostUsd} />
        </p>
        {lastActivity && (
          <p className="ai-usage__last">
            <span><History size={15} aria-hidden="true" />{lastAction}</span>
            {lastActivity.incomplete && !lastActivity.tokens
              ? <span className="ai-usage__missing">Usage unavailable</span>
              : <UsageDetails count={lastActivity.tokens} cost={lastActivity.costUsd} />}
          </p>
        )}
        {incomplete && <small>Totals exclude usage we couldn’t track.</small>}
        {!persistent && <small>{storageNote}</small>}
      </div>
      <Tooltip label={`We estimate costs using Gemini’s published rates in USD. Rescoring uses no AI tokens. ${storageNote}`}>
        <button type="button" aria-label="How AI usage is calculated"><Info size={16} /></button>
      </Tooltip>
    </section>
  )
}
