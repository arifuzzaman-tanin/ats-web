import { BarChart3, LoaderCircle, Sparkles, Target } from 'lucide-react'
import type { ScanMode } from '../../../types/resume'

export type { ScanMode } from '../../../types/resume'

interface ScanOptionsProps {
  disabled: boolean
  aiDisabled?: boolean
  quickDisabled?: boolean
  isPending: boolean
  activeMode?: ScanMode
  onScan: (mode: ScanMode) => void
}

export function ScanOptions({ disabled, aiDisabled, quickDisabled, isPending, activeMode, onScan }: ScanOptionsProps) {
  const controlsDisabled = disabled || isPending

  return (
    <div className="scan-options" aria-label="Resume scan options">
      <div className="scan-options__intro">
        <span className="scan-options__intro-icon" aria-hidden="true">
          <Target size={31} strokeWidth={2.2} />
        </span>
        <div>
          <h2>Ready to check the match?</h2>
          <p>Choose how you want to scan your resume.</p>
        </div>
      </div>

      <div className="scan-options__choices">
        <button
          type="button"
          className="scan-option scan-option--ai"
          disabled={controlsDisabled || aiDisabled}
          onClick={() => onScan('ai')}
        >
          <span className="scan-option__icon" aria-hidden="true">
            {isPending && activeMode === 'ai' ? (
              <LoaderCircle className="scan-option__spinner" size={29} />
            ) : (
              <Sparkles size={30} fill="currentColor" />
            )}
          </span>
          <span className="scan-option__copy">
            <span className="scan-option__title-row">
              <strong>{isPending && activeMode === 'ai' ? 'Scanning with AI…' : 'Scan with AI'}</strong>
              <span className="scan-option__badge">Recommended</span>
            </span>
            <span>Get a detailed match, insights, and improvement tips.</span>
          </span>
        </button>

        <button
          type="button"
          className="scan-option scan-option--quick"
          disabled={controlsDisabled || quickDisabled}
          onClick={() => onScan('quick')}
        >
          <span className="scan-option__icon" aria-hidden="true">
            {isPending && activeMode === 'quick' ? (
              <LoaderCircle className="scan-option__spinner" size={29} />
            ) : (
              <BarChart3 size={30} />
            )}
          </span>
          <span className="scan-option__copy">
            <span className="scan-option__title-row">
              <strong>{isPending && activeMode === 'quick' ? 'Scanning…' : 'Quick Scan'}</strong>
            </span>
            <span>Get a simple match score in seconds.</span>
          </span>
        </button>
      </div>
    </div>
  )
}
