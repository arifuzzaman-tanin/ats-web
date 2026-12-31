import axios from 'axios'
import { checkRateLimit } from '../../../services/rateLimits'
import { apiClient } from '../../../services/apiClient'
import { API_ENDPOINTS } from '../../../services/endpoints'
import type { GenerateResumeRequest, GenerateResumeResponse } from '../../../types/resume'

export async function generateResume(request: GenerateResumeRequest): Promise<string> {
  try {
    const response = await apiClient.post<GenerateResumeResponse>(
      API_ENDPOINTS.generateResume,
      request,
    )
    if (!response.data.resume?.trim()) throw new Error('The AI returned an empty resume.')
    return response.data.resume.trim()
  } catch (error) {
    checkRateLimit(error, 'generate_resume')
    if (axios.isAxiosError<{ error?: string }>(error)) {
      throw new Error(error.response?.data?.error || 'Unable to generate your resume.', {
        cause: error,
      })
    }
    throw error
  }
}
