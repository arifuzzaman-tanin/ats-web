import { newActivity, recordUsage } from '../../../store/aiUsageStore'
import { z } from 'zod'
import axios from 'axios'
import { checkRateLimit } from '../../../services/rateLimits'
import { apiClient } from '../../../services/apiClient'
import { API_ENDPOINTS } from '../../../services/endpoints'
import type { ExtractSkillsRequest, ExtractSkillsResponse } from '../../../types/resume'
import { getResumeStatus } from '../utils/getResumeStatus'

const resumeSkillSchema = z.object({
  name: z.string(),
  display_phrase: z.string().optional(),
  is_available_in_resume: z.boolean(),
  category: z.string().optional(),
  job_description_evidence: z.array(z.string()).optional(),
  resume_evidence: z.array(z.string()).optional(),
})

const extractSkillsResponseSchema = z.object({
  comma_separated_missing_skills: z.string().default(''),
  resume_score_in_percentage: z.number(),
  skills: z.array(resumeSkillSchema),
  total_matching_skills_in_resume: z.number(),
  total_missing_skills_in_resume: z.number(),
  total_required_skills_in_job_description: z.number(),
  score_scope: z.string().optional(),
  skill_extraction_method: z.string().optional(),
  warning: z.string().optional(),
})

export function normalizeExtractSkillsResponse(data: unknown): ExtractSkillsResponse {
  const parsed = extractSkillsResponseSchema.parse(data)
  const score = Math.max(0, Math.min(100, parsed.resume_score_in_percentage))

  return {
    ...parsed,
    resume_score_in_percentage: score,
    resume_status: getResumeStatus(score),
  }
}

export async function extractSkills(
  request: ExtractSkillsRequest,
  activity = newActivity('AI scan'),
): Promise<ExtractSkillsResponse> {
  try {
    const response = await apiClient.post<unknown>(API_ENDPOINTS.extractSkills, request)
    if (request.scan_mode === 'ai') await recordUsage(activity, response.data)
    return normalizeExtractSkillsResponse(response.data)
  } catch (error) {
    if (request.scan_mode === 'ai' && axios.isAxiosError(error) && error.response?.data?.ai_usage) {
      await recordUsage(activity, error.response.data)
    }
    checkRateLimit(error, request.scan_mode === 'ai' ? 'ai_scan' : 'quick_scan')
    if (axios.isAxiosError(error)) {
      const message = (error.response?.data as { error?: unknown } | undefined)?.error
      if (typeof message === 'string' && message) throw new Error(message, { cause: error })
    }
    throw error
  }
}
