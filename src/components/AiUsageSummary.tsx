import { Info, Sparkles } from 'lucide-react'
import { useAiUsage } from '../store/aiUsageStore'
import { Tooltip } from './ui/Tooltip/Tooltip'
import './AiUsageSummary.scss'

function dollars(value: number) {
  return value > 0 && value < 0.0001 ? '<$0.0001' : '$' + value.toFixed(4)
}

export function AiUsageSummary() {
  const { totalTokens, totalCostUsd, lastActivity, persistent, incomplete } = useAiUsage()
  const storage = persistent ? 'Saved in this browser' : 'This tab only • Storage unavailable'
  return (
    <section className="ai-usage" aria-label="AI usage summary">
      <div>
        <h2>
          <Sparkles size={16} aria-hidden="true" /> AI usage
          <Tooltip label="Estimates use Gemini’s published USD rates for input, cached and output tokens, including thinking. Your bill may differ. Generation includes its automatic rescan. Clearing site data resets these totals.">
            <button type="button" aria-label="How AI usage is calculated"><Info size={15} /></button>
          </Tooltip>
        </h2>
        <small>{storage}</small>
      </div>
      <div className="ai-usage__total">
        <small>Total tokens</small>
        <strong>{totalTokens.toLocaleString('en-US')}</strong>
      </div>
      <div className="ai-usage__total">
        <small>Estimated cost</small>
        <strong>{dollars(totalCostUsd)} USD</strong>
      </div>
      <div className="ai-usage__last" aria-live="polite">
        <small>Last activity{lastActivity && ' · ' + lastActivity.type}</small>
        {!lastActivity ? 'No AI activity yet' : lastActivity.incomplete && !lastActivity.tokens
          ? 'Usage unavailable'
          : lastActivity.tokens.toLocaleString('en-US') + ' tokens · ' + dollars(lastActivity.costUsd)}
        {incomplete && <small>Some usage unavailable. Totals are partial.</small>}
      </div>
    </section>
  )
}
