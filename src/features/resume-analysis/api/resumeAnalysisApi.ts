import { SCAN_CACHE_KEY } from '../../../store/resumeStore'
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

async function fingerprint(request: ExtractSkillsRequest) {
  try {
    const input = JSON.stringify([apiClient.defaults.baseURL, request.resume.trim(), request.job_description.trim()])
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  } catch {
    return undefined
  }
}

async function readCachedScan(key: string) {
  try {
    const entry = JSON.parse(sessionStorage.getItem(SCAN_CACHE_KEY) ?? 'null')
    if (entry?.key !== key || !entry.version) return
    // Validate against the currently deployed model and prompt before reusing evidence.
    const { data } = await apiClient.get(API_ENDPOINTS.extractSkills)
    if (data.scan_version === entry.version) return normalizeExtractSkillsResponse(entry.result)
  } catch {
    // Fall back to a fresh scan on stale data or unavailable storage.
  }
}

export async function extractSkills(
  request: ExtractSkillsRequest,
  activity = newActivity('AI scan'),
): Promise<ExtractSkillsResponse> {
  const rescore = request.scan_keywords !== undefined
  const ai = request.scan_mode === 'ai' && !rescore
  const key = ai ? await fingerprint(request) : undefined
  if (key) {
    const cached = await readCachedScan(key)
    if (cached) return { ...cached, fromCache: true }
  }
  try {
    const response = await apiClient.post<{ scan_version?: string }>(API_ENDPOINTS.extractSkills, request)
    if (ai) await recordUsage(activity, response.data)
    const result = normalizeExtractSkillsResponse(response.data)
    const version = response.data.scan_version
    if (key && version && result.skills.length && !result.warning) {
      try {
        sessionStorage.setItem(SCAN_CACHE_KEY, JSON.stringify({ key, version, result }))
      } catch {
        // Scanning still works with storage disabled.
      }
    }
    return result
  } catch (error) {
    if (ai && axios.isAxiosError(error) && error.response?.data?.ai_usage) {
      await recordUsage(activity, error.response.data)
    }
    checkRateLimit(error, rescore ? 'rescore' : ai ? 'ai_scan' : 'quick_scan')
    if (axios.isAxiosError(error)) {
      const message = (error.response?.data as { error?: unknown } | undefined)?.error
      if (typeof message === 'string' && message) throw new Error(message, { cause: error })
    }
    throw error
  }
}
