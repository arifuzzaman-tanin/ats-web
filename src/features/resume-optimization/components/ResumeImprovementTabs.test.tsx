import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ExtractSkillsResponse } from '../../../types/resume'
import { useResumeStore } from '../../../store/resumeStore'
import { ResumeImprovementTabs } from './ResumeImprovementTabs'

const result: ExtractSkillsResponse = {
  comma_separated_missing_skills: 'Docker',
  resume_score_in_percentage: 75,
  resume_status: 'Good',
  skills: [{ name: 'Docker', is_available_in_resume: false }],
  total_matching_skills_in_resume: 0,
  total_missing_skills_in_resume: 1,
  total_required_skills_in_job_description: 1,
}

describe('ResumeImprovementTabs', () => {
  beforeEach(() => {
    useResumeStore.getState().resetAll()
  })

  it('shows the prompt builder without generation tabs', () => {
    render(<ResumeImprovementTabs result={result} />)

    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByText('AI Resume Generation')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Build your tailored prompt' }),
    ).toBeInTheDocument()
    expect(
      screen.getByLabelText(/strengthen measurable results already in the resume/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Strengthen measurable impact' }),
    ).toBeChecked()
  })

  it('checks quantitative achievements by default for every new result', () => {
    useResumeStore.getState().setIncludeQuantitativeAchievements(false)
    useResumeStore.getState().setAnalysisResult(result)

    render(<ResumeImprovementTabs result={result} />)

    expect(
      screen.getByRole('checkbox', { name: 'Strengthen measurable impact' }),
    ).toBeChecked()
  })

  it('shows the AI builder only for an AI scan and unlocks actions after generation', async () => {
    useResumeStore.getState().setResumeText('Built React applications and improved delivery by 20%.')
    useResumeStore.getState().setJobDescription('Senior React Developer')
    useResumeStore.getState().setSelectedScanMode('ai')

    render(<ResumeImprovementTabs result={{
      ...result,
      skills: [{ name: 'React', is_available_in_resume: true }],
      total_matching_skills_in_resume: 1,
      total_missing_skills_in_resume: 0,
    }} />)

    expect(screen.queryByText('Build your tailored prompt')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'AI Resume Builder' })).toBeInTheDocument()

    const previewButton = screen.getByRole('button', { name: 'Preview & Edit Resume' })
    const pdfButton = screen.getByRole('button', { name: 'Download PDF' })
    const wordButton = screen.getByRole('button', { name: 'Download DOCX' })
    expect(previewButton).toBeDisabled()
    expect(pdfButton).toBeDisabled()
    expect(wordButton).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Generate Resume' }))

    expect(await screen.findByText(/demo resume is ready/i)).toBeInTheDocument()
    expect(previewButton).toBeEnabled()
    expect(pdfButton).toBeEnabled()
    expect(wordButton).toBeEnabled()
    expect(useResumeStore.getState().generatedResumeSfdt).toContain('MAYA THOMPSON')
  })
})
