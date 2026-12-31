import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ResumeStatusStepper } from './ResumeStatusStepper'

describe('ResumeStatusStepper', () => {
  it.each([
    ['Below Average', 1, '#ef4444'],
    ['Average', 2, '#f59e0b'],
    ['Good', 3, '#10b981'],
    ['Excellent', 4, '#2563eb'],
    ['Best', 5, '#7c3aed'],
  ] as const)('shows the correct progress for %s', (status, count, color) => {
    render(<ResumeStatusStepper status={status} />)

    const stepper = screen.getByLabelText('Resume status: ' + status)
    expect(stepper.style.getPropertyValue('--status-color')).toBe(color)
    expect(stepper.querySelectorAll('.status-stepper__bar')).toHaveLength(5)
    expect(stepper.querySelectorAll('.is-active .status-stepper__bar')).toHaveLength(count)
    expect(screen.getByText(status).closest('.status-stepper__step')).toHaveClass('is-current')
  })
})
