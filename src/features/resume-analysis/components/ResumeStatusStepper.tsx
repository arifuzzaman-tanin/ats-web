import type { CSSProperties } from 'react'
import type { ResumeStatus } from '../../../types/resume'
import {
  AI_RESUME_STATUSES,
  RESUME_STATUSES,
  RESUME_STATUS_COLORS,
} from '../utils/getResumeStatus'

interface ResumeStatusStepperProps {
  status: ResumeStatus
  isAi?: boolean
}

export function ResumeStatusStepper({ status, isAi = false }: ResumeStatusStepperProps) {
  const statuses = isAi ? AI_RESUME_STATUSES : RESUME_STATUSES
  const currentIndex = statuses.indexOf(status)

  if (status === 'Not Applicable') {
    return <div className="status-stepper" aria-label="Resume status: Not Applicable" />
  }

  return (
    <div
      className="status-stepper"
      style={{ '--status-color': RESUME_STATUS_COLORS[status] } as CSSProperties}
      aria-label={`Resume status: ${status}`}
    >
      {statuses.map((item, index) => {
        const isActive = index <= currentIndex
        const isCurrent = index === currentIndex

        return (
          <div
            className={`status-stepper__step ${isActive ? 'is-active' : ''} ${
              isCurrent ? 'is-current' : ''
            }`.trim()}
            key={item}
          >
            <span className="status-stepper__bar" aria-hidden="true" />
            <span className="status-stepper__label">{item}</span>
          </div>
        )
      })}
    </div>
  )
}
