import { act, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { newActivity, useAiUsage } from '../store/aiUsageStore'
import { AiUsageSummary } from './AiUsageSummary'

it('shows the summary only while tracked usage exists', () => {
  render(<AiUsageSummary visible />)
  const summary = () => screen.queryByLabelText('Your AI usage')
  expect(summary()).toBeNull()

  act(() => useAiUsage.setState({
    lastActivity: { ...newActivity('AI scan'), incomplete: true },
    incomplete: true,
  }))
  expect(summary()).toBeNull()

  act(() => useAiUsage.setState({ totalTokens: 622, totalCostUsd: 0.0008136 }))
  expect(screen.getByText('Total AI usage').closest('p')).toHaveTextContent(/622 tokens\s*≈\$0.0008/)
  expect(screen.getByText('Last scan').closest('p')).toHaveTextContent('Usage unavailable')

  act(() => useAiUsage.setState({
    lastActivity: { ...newActivity('AI scan'), tokens: 1, costUsd: 0.000001 },
  }))
  expect(screen.getByText('Last scan').closest('p')).toHaveTextContent(/1 token\s*<\$0.0001/)

  act(() => useAiUsage.setState({
    lastActivity: { ...newActivity('Resume generation'), tokens: 450, costUsd: 0.0006 },
  }))
  expect(screen.getByText('Last resume').closest('p')).toHaveTextContent(/450 tokens\s*≈\$0.0006/)

  act(() => useAiUsage.setState(useAiUsage.getInitialState()))
  expect(summary()).toBeNull()
})

it('keeps call counts and generation details out of the resume summary', () => {
  const call = {
    stage: 'generation', model: 'test-model', duration_ms: 1450, input_tokens: 130, output_tokens: 30,
    estimated_cost_usd: 0.000114, complete: true, failed: false,
  }
  act(() => useAiUsage.setState({
    totalTokens: 160,
    lastActivity: { ...newActivity('Resume generation'), tokens: 160, calls: [call] },
  }))
  render(<AiUsageSummary visible />)
  expect(screen.getByText('Last resume').closest('p')).toHaveTextContent('160 tokens')
  expect(screen.queryByText(/AI calls?|generation|test-model/i)).toBeNull()
  act(() => useAiUsage.setState(useAiUsage.getInitialState()))
})
