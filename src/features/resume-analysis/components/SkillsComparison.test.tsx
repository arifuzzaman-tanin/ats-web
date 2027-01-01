import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExtractSkillsResponse } from '../../../types/resume'
import { SkillsComparison } from './SkillsComparison'
import { useResumeStore } from '../../../store/resumeStore'

let writeTextMock: ReturnType<typeof vi.fn>

const result: ExtractSkillsResponse = {
  comma_separated_missing_skills: 'docker, aws',
  resume_score_in_percentage: 78,
  resume_status: 'Excellent',
  skills: [
    {
      name: 'React',
      is_available_in_resume: true,
      job_description_evidence: ['React'],
      resume_evidence: ['React applications'],
    },
    { name: 'Docker', is_available_in_resume: false },
    { name: 'AWS', is_available_in_resume: false },
  ],
  total_matching_skills_in_resume: 1,
  total_missing_skills_in_resume: 2,
  total_required_skills_in_job_description: 3,
}

describe('SkillsComparison', () => {
  beforeEach(() => {
    useResumeStore.getState().resetAll()
    writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    })
  })

  it('groups missing skills before found skills', () => {
    render(<SkillsComparison result={result} />)

    expect(screen.getByRole('heading', { name: 'Skills Not Found in Your Resume' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Skills Found in Your Resume' })).toBeInTheDocument()
    expect(screen.queryByText('Add or highlight')).not.toBeInTheDocument()
    expect(screen.queryByText('Matched')).not.toBeInTheDocument()
    expect(screen.getByText('Docker')).toBeInTheDocument()
    expect(screen.getByText('AWS')).toBeInTheDocument()
    expect(screen.getByText('React')).toBeInTheDocument()
    expect(screen.queryByText('Job: React')).not.toBeInTheDocument()
    expect(screen.queryByText('Resume: React applications')).not.toBeInTheDocument()
  })

  it('hides the missing skills section and AI instructions when all skills match', () => {
    useResumeStore.getState().setSelectedScanMode('ai')
    render(<SkillsComparison result={{
      ...result,
      skills: result.skills.filter(skill => skill.is_available_in_resume),
      comma_separated_missing_skills: '',
      total_missing_skills_in_resume: 0,
      total_required_skills_in_job_description: 1,
    }} />)

    expect(screen.queryByText('Skills Not Found in Your Resume')).not.toBeInTheDocument()
    expect(screen.queryByText(/All missing skills start checked/)).not.toBeInTheDocument()
    expect(screen.getByText('React')).toBeInTheDocument()
  })

  it('copies the searchable AI keyword separately from the job proficiency requirement', async () => {
    useResumeStore.getState().setSelectedScanMode('ai')
    const skills = [{ name: 'C#', display_phrase: 'Expert in C#', is_available_in_resume: true }]
    render(<SkillsComparison result={{ ...result, skills }} />)
    expect(screen.getByText('C#')).toBeInTheDocument()
    expect(screen.getByText(/Job wording .*Expert in C#/)).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByLabelText('Copy C#'))
      fireEvent.click(screen.getByLabelText('Copy skills found in your resume'))
    })
    expect(writeTextMock.mock.calls).toEqual([['C#'], ['C#']])
  })

  it('shows and copies the requirement but confirms only its subject', async () => {
    const skills = [{ name: 'C#', display_phrase: 'Expert in C#', is_available_in_resume: false }]
    render(<SkillsComparison result={{ ...result, skills }} />)
    expect(screen.getByText('Expert in C#')).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByLabelText('Copy Expert in C#'))
      fireEvent.click(screen.getByLabelText('Copy skills not found in your resume'))
    })
    expect(writeTextMock.mock.calls).toEqual([['Expert in C#'], ['Expert in C#']])
    fireEvent.click(screen.getByLabelText('Remove C# from missing skills'))
    expect(useResumeStore.getState().confirmedMissingSkills).toEqual(['C#'])
  })

  it('copies missing and found skill lists', async () => {
    render(<SkillsComparison result={result} />)

    await act(async () => { fireEvent.click(screen.getByLabelText('Copy skills not found in your resume')) })
    expect(writeTextMock).toHaveBeenCalledWith('Docker, AWS')

    await act(async () => { fireEvent.click(screen.getByLabelText('Copy skills found in your resume')) })
    expect(writeTextMock).toHaveBeenCalledWith('React')
  })

  it('copies an individual skill from its row', async () => {
    render(<SkillsComparison result={result} />)

    await act(async () => { fireEvent.click(screen.getByLabelText('Copy Docker')) })

    expect(writeTextMock).toHaveBeenCalledWith('Docker')
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Copied')
  })

  it('dismisses a missing skill and confirms it for resume generation', () => {
    render(<SkillsComparison result={result} />)

    fireEvent.click(screen.getByLabelText('Remove Docker from missing skills'))

    expect(screen.queryByText('Docker')).not.toBeInTheDocument()
    expect(useResumeStore.getState().confirmedMissingSkills).toEqual(['Docker'])

    fireEvent.click(screen.getByLabelText('Remove AWS from missing skills'))
    expect(screen.queryByLabelText('Missing skills')).not.toBeInTheDocument()
    expect(screen.getByText('React')).toBeInTheDocument()
  })

  it('selects all missing AI skills by default and respects unchecked skills on rescan', () => {
    useResumeStore.getState().setSelectedScanMode('ai')
    useResumeStore.getState().setAnalysisResult(result)
    render(<SkillsComparison result={result} />)
    const checkbox = screen.getByRole('checkbox', { name: 'I have Docker' })
    expect(checkbox).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'I have AWS' })).toBeChecked()
    expect(screen.getByLabelText('Missing skills')).toHaveTextContent('Docker')
    expect(useResumeStore.getState().confirmedMissingSkills).toEqual(['Docker', 'AWS'])
    fireEvent.click(checkbox)
    expect(checkbox).not.toBeChecked()
    expect(useResumeStore.getState().confirmedMissingSkills).toEqual(['AWS'])
    fireEvent.click(checkbox)
    expect(checkbox).toBeChecked()
  })

  it('keeps exclusions through generation and resets them on a new scan', () => {
    const store = useResumeStore.getState()
    store.setSelectedScanMode('ai')
    store.setAnalysisResult(result)
    store.unconfirmMissingSkill('Docker')
    store.setGeneratedAnalysisResult(result)
    expect(useResumeStore.getState().confirmedMissingSkills).toEqual(['AWS'])
    store.setAnalysisResult(result)
    expect(useResumeStore.getState().confirmedMissingSkills).toEqual(['Docker', 'AWS'])
  })
})
