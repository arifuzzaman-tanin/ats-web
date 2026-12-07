import type { ExtractSkillsResponse } from '../../../types/resume'
import { summarizeSkills } from '../../resume-analysis/utils/skillUtils'

interface GenerateTailoredResumeOptions {
  resumeText: string
  jobDescription: string
  result: ExtractSkillsResponse
  strengthenMeasurableImpact: boolean
}

function inferTargetRole(jobDescription: string) {
  const firstUsefulLine = jobDescription
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 2)

  if (!firstUsefulLine) return 'Target role'
  return firstUsefulLine.replace(/^(job title|position|role)\s*:\s*/i, '').slice(0, 90)
}

function emphasizeSupportedMetrics(resumeText: string) {
  return resumeText
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim()
      if (!trimmed || !/\d/.test(trimmed) || /^[•\-*]/.test(trimmed)) return line
      return `• ${trimmed}`
    })
    .join('\n')
}

export function generateTailoredResume({
  resumeText,
  jobDescription,
  result,
  strengthenMeasurableImpact,
}: GenerateTailoredResumeOptions) {
  const { foundSkillNames } = summarizeSkills(result)
  const targetRole = inferTargetRole(jobDescription)
  const sourceResume = strengthenMeasurableImpact
    ? emphasizeSupportedMetrics(resumeText.trim())
    : resumeText.trim()
  const skills = foundSkillNames.length > 0 ? foundSkillNames.join(' • ') : 'See experience below'

  return [
    'PROFESSIONAL PROFILE',
    `Candidate targeting ${targetRole}, with resume-verified experience aligned to ${foundSkillNames.slice(0, 5).join(', ') || 'the role requirements'}.`,
    '',
    'CORE SKILLS',
    skills,
    '',
    'PROFESSIONAL EXPERIENCE & QUALIFICATIONS',
    sourceResume,
  ].join('\n')
}
