import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { newActivity, recordUsage, useAiUsage } from './aiUsageStore'
import { apiClient } from '../services/apiClient'
import { extractSkills } from '../features/resume-analysis/api/resumeAnalysisApi'
import { generateResume } from '../features/resume-optimization/api/resumeOptimizationApi'

const key = 'ats.aiUsage.v1'
const usage = (id: string) => ({
  request_id: id, input_tokens: 1000, output_tokens: 200,
  total_tokens: 1200, estimated_cost_usd: 0.000773,
})
const request = { resume: 'private resume', job_description: 'private job' }
const scan = {
  resume_score_in_percentage: 100, skills: [], total_matching_skills_in_resume: 0,
  total_missing_skills_in_resume: 0, total_required_skills_in_job_description: 0,
}
const sync = () => window.dispatchEvent(new StorageEvent('storage', { key }))

describe('AI usage', () => {
  beforeEach(() => {
    localStorage.removeItem(key)
    sync()
  })
  afterEach(() => { vi.restoreAllMocks() })

  it('counts five AI scans once each, excludes Quick Scan and persists only usage', async () => {
    const post = vi.spyOn(apiClient, 'post')
    for (const id of ['a', 'b', 'c', 'd', 'e', 'e']) {
      post.mockResolvedValueOnce({ data: { ...scan, ai_usage: usage(id) } })
      await extractSkills({ ...request, scan_mode: 'ai' })
    }
    post.mockResolvedValueOnce({ data: { ...scan, ai_usage: usage('quick') } })
    await extractSkills({ ...request, scan_mode: 'quick' })
    const saved = localStorage.getItem(key)!
    expect(saved).not.toContain('private')
    expect(JSON.parse(saved)).toMatchObject({
      totalTokens: 6000, totalInputTokens: 5000, totalOutputTokens: 1000,
      totalCostUsd: 0.003865, lastActivity: { type: 'AI scan', tokens: 1200 },
    })
    localStorage.removeItem(key)
    sync()
    expect(useAiUsage.getState().totalTokens).toBe(0)
    localStorage.setItem(key, saved)
    sync()
    expect(useAiUsage.getState().totalTokens).toBe(6000)
  })

  it('charges generation once and excludes the automatic keyword rescore', async () => {
    vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: { resume: 'Draft', ai_usage: usage('draft') } })
      .mockResolvedValueOnce({ data: scan })
    const activity = newActivity('Resume generation')
    await generateResume({
      ...request, confirmed_missing_skills: [], include_quantitative_achievements: true,
    }, activity)
    await extractSkills({ ...request, scan_mode: 'ai', scan_keywords: ['Docker'] }, activity)
    expect(useAiUsage.getState()).toMatchObject({
      totalTokens: 1200, totalCostUsd: 0.000773, incomplete: false,
      lastActivity: { type: 'Resume generation', tokens: 1200, costUsd: 0.000773 },
    })
  })

  it('keeps known totals on missing metadata and handles disabled storage', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    await recordUsage(newActivity('AI scan'), { ai_usage: usage('ok') })
    await recordUsage(newActivity('AI scan'), {})
    expect(useAiUsage.getState()).toMatchObject({
      persistent: false, totalTokens: 1200, incomplete: true, lastActivity: { incomplete: true },
    })
  })

  it('includes reported tokens even when response validation fails on the server', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce({
      isAxiosError: true, response: { status: 502, data: { ai_usage: usage('invalid'), error: 'Invalid draft' } },
    })
    await expect(extractSkills({ ...request, scan_mode: 'ai' })).rejects.toThrow('Invalid draft')
    expect(useAiUsage.getState().totalTokens).toBe(1200)
  })
})
