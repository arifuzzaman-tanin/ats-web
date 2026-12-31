import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../../services/apiClient'
import { extractSkills, normalizeExtractSkillsResponse } from './resumeAnalysisApi'
import { summarizeSkills } from '../utils/skillUtils'

describe('resumeAnalysisApi transformation', () => {
  it('normalizes response and derives missing/found skills', () => {
    const response = normalizeExtractSkillsResponse({
      comma_separated_missing_skills: 'docker',
      resume_score_in_percentage: 78,
      resume_status: 'Excellent',
      skills: [
        { name: 'python', is_available_in_resume: true },
        { name: 'docker', is_available_in_resume: false },
      ],
      total_matching_skills_in_resume: 1,
      total_missing_skills_in_resume: 1,
      total_required_skills_in_job_description: 2,
    })

    const summary = summarizeSkills(response)

    expect(response.resume_status).toBe('Excellent')
    expect(summary.missingSkillNames).toEqual(['docker'])
    expect(summary.foundSkillNames).toEqual(['python'])
  })

  it.each([
    [20, 'Poor', 'Below Average'],
    [40, 'Fair', 'Average'],
    [60, 'Good', 'Good'],
    [80, 'Very Good', 'Excellent'],
    [81, 'Excellent', 'Best'],
  ] as const)('uses the Quick Scan scale for a score of %s', (score, label, expected) => {
    const response = normalizeExtractSkillsResponse({
      resume_score_in_percentage: score,
      resume_status: label,
      skills: [],
      total_matching_skills_in_resume: 0,
      total_missing_skills_in_resume: 0,
      total_required_skills_in_job_description: 0,
    })

    expect(response.resume_status).toBe(expected)
  })

  it('sends the selected scan mode in the request body', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        comma_separated_missing_skills: '',
        resume_score_in_percentage: 100,
        resume_status: 'Best',
        skills: [],
        total_matching_skills_in_resume: 0,
        total_missing_skills_in_resume: 0,
        total_required_skills_in_job_description: 0,
      },
    })

    await extractSkills({ resume: 'Resume', job_description: 'Job', scan_mode: 'ai' })

    expect(post).toHaveBeenCalledWith('/extract_skills', {
      resume: 'Resume',
      job_description: 'Job',
      scan_mode: 'ai',
    })
  })
})
