import { act, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { newActivity, useAiUsage } from '../store/aiUsageStore'
import { AiUsageSummary } from './AiUsageSummary'

it('shows the summary only while tracked usage exists', () => {
  render(<AiUsageSummary />)
  const summary = () => screen.queryByLabelText('Your AI usage')
  expect(summary()).toBeNull()

  act(() => useAiUsage.setState({
    lastActivity: { ...newActivity('AI scan'), incomplete: true },
    incomplete: true,
  }))
  expect(summary()).toBeNull()

  act(() => useAiUsage.setState({ totalTokens: 622, totalCostUsd: 0.0008136 }))
  expect(summary()).toHaveTextContent('622 AI tokens')

  act(() => useAiUsage.setState(useAiUsage.getInitialState()))
  expect(summary()).toBeNull()
})
