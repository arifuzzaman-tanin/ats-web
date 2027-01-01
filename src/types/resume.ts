export type ResumeStatus =
  | 'Below Average'
  | 'Average'
  | 'Good'
  | 'Excellent'
  | 'Best'

export type ResumeInputMode = 'upload' | 'paste'

export type ScanMode = 'ai' | 'quick'

export interface ResumeSkill {
  display_phrase?: string
  name: string
  is_available_in_resume: boolean
  category?: string
  job_description_evidence?: string[]
  resume_evidence?: string[]
}

export interface ExtractSkillsRequest {
  job_description: string
  resume: string
  scan_mode?: ScanMode
  scan_keywords?: string[]
}

export interface ExtractSkillsResponse {
  fromCache?: boolean
  comma_separated_missing_skills: string
  resume_score_in_percentage: number
  resume_status: ResumeStatus
  skills: ResumeSkill[]
  total_matching_skills_in_resume: number
  total_missing_skills_in_resume: number
  total_required_skills_in_job_description: number
  score_scope?: string
  skill_extraction_method?: string
  warning?: string
}

export interface UploadedFileMetadata {
  name: string
  size: number
  type: string
}

export interface ResumeOptimizationRequest {
  resume: string
  jobDescription: string
  missingSkills: string[]
  foundSkills: string[]
  includeQuantitativeAchievements: boolean
}

export interface GenerateResumeRequest {
  resume: string
  job_description: string
  include_quantitative_achievements: boolean
  confirmed_missing_skills: string[]
  scan_evidence?: Record<string, string[]>
  scan_keywords?: string[]
}

export interface GenerateResumeResponse {
  resume: string
}
