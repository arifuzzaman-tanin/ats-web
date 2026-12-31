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
        { name: 'python', display_phrase: 'Expert in Python', is_available_in_resume: true },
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
    expect(summary.foundSkills[0].display_phrase).toBe('Expert in Python')
  })

  it('preserves backend skill decisions and counts for context-sensitive labels', () => {
    const skills = [
      { name: 'BASIC', is_available_in_resume: true },
      { name: 'shipping logistics', is_available_in_resume: false },
    ]
    const response = normalizeExtractSkillsResponse({
      skills,
      resume_score_in_percentage: 50,
      total_matching_skills_in_resume: 1,
      total_missing_skills_in_resume: 1,
      total_required_skills_in_job_description: 2,
      comma_separated_missing_skills: 'shipping logistics',
    })
    expect(response.skills).toEqual(skills)
    expect(response.resume_score_in_percentage).toBe(50)
    expect(response.comma_separated_missing_skills).toBe('shipping logistics')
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
