import { Clock3 } from 'lucide-react'
import './CooldownNotice.css'

interface Props {
  seconds: number
  action: 'AI scan' | 'Quick Scan' | 'resume generation' | 'rescore'
  suggestQuick?: boolean
}

export function CooldownNotice({ seconds, action, suggestQuick }: Props) {
  if (!seconds) return null
  return (
    <div className="cooldown-notice" role="status">
      <Clock3 size={19} aria-hidden="true" />
      <span>
        {action === 'rescore'
          ? 'Your resume is ready. You can update its score in '
          : `You've reached the ${action} limit. Try again in `}
        <strong role="timer" aria-live="off">{seconds} {seconds === 1 ? 'second' : 'seconds'}</strong>
        {suggestQuick ? ', or use Quick Scan now.' : '.'}
        {action === 'resume generation' && ' Your changes are safe.'}
      </span>
    </div>
  )
}
