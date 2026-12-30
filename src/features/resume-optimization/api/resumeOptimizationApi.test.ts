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
