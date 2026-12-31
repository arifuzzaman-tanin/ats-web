import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../../services/apiClient'
import { generateResume } from './resumeOptimizationApi'

vi.mock('../../../services/apiClient', () => ({
  apiClient: { post: vi.fn() },
}))

describe('generateResume', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns the single generated resume response', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { resume: '  # Candidate  ' } })

    await expect(generateResume({
      resume: 'Source',
      job_description: 'Job',
      include_quantitative_achievements: true,
      confirmed_missing_skills: [],
    })).resolves.toBe('# Candidate')

    expect(apiClient.post).toHaveBeenCalledTimes(1)
  })

  it.each([
    [429, {}, 'Too many requests'],
    [503, { code: 'AI_QUOTA_EXCEEDED' }, 'Our AI service has reached its usage limit'],
  ])('handles status %s without a retry time', async (status, data, message) => {
    vi.mocked(apiClient.post).mockRejectedValueOnce({ isAxiosError: true, response: { status, data } })
    await expect(generateResume({
      resume: 'Source', job_description: 'Job', include_quantitative_achievements: true,
      confirmed_missing_skills: [],
    })).rejects.toThrow(message)
  })

  it('rejects an empty generated resume', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { resume: ' ' } })
    await expect(generateResume({
      resume: 'Source',
      job_description: 'Job',
      include_quantitative_achievements: true,
      confirmed_missing_skills: [],
    })).rejects.toThrow('empty resume')
  })
})
