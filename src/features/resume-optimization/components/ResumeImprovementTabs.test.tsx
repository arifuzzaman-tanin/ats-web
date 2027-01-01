import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ResumeAnalysisPage } from '../../../pages/ResumeAnalysisPage/ResumeAnalysisPage'
import { extractSkills } from '../../resume-analysis/api/resumeAnalysisApi'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExtractSkillsResponse } from '../../../types/resume'
import { useResumeStore } from '../../../store/resumeStore'
import { useAiUsage } from '../../../store/aiUsageStore'
import { ResumeImprovementTabs } from './ResumeImprovementTabs'
import { checkRateLimit } from '../../../services/rateLimits'
import { generateResume } from '../api/resumeOptimizationApi'
import { formattedTextToSfdt } from '../services/resumeDocumentConversion'

vi.mock('./ResumeDocumentEditor', () => ({
  ResumeDocumentEditor: ({ onClose }: { onClose: (sfdt: string) => void }) => (
    <button onClick={() => onClose(formattedTextToSfdt('Edited **React** experience'))}>
      Close edited document
    </button>
  ),
}))

vi.mock('../api/resumeOptimizationApi', () => ({
  generateResume: vi.fn().mockResolvedValue('# TEST CANDIDATE\n## Experience\n- Built React applications with Docker.'),
}))

vi.mock('../../resume-analysis/api/resumeAnalysisApi', () => ({ extractSkills: vi.fn() }))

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
    vi.clearAllMocks()
    vi.mocked(extractSkills).mockResolvedValue(result)
    useResumeStore.getState().resetAll()
  })

  it.each(['quick', 'ai'] as const)('only shows saved AI usage in AI mode (scan: %s)', (mode) => {
    const store = useResumeStore.getState()
    store.setSelectedScanMode(mode)
    store.setAnalysisResult(result)
    const previousUsage = useAiUsage.getState()
    useAiUsage.setState({ totalTokens: 100 })
    try {
      render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
      expect(Boolean(screen.queryByLabelText('Your AI usage'))).toBe(mode === 'ai')
    } finally {
      useAiUsage.setState(previousUsage)
    }
  })

  it('rescans the generated document and updates the visible score and skill groups', async () => {
    const store = useResumeStore.getState()
    store.setSelectedScanMode('ai')
    store.setResumeText('Original experience')
    store.setJobDescription('Docker required')
    store.setAnalysisResult({ ...result, resume_score_in_percentage: 0 })
    store.setIncludeQuantitativeAchievements(false)
    store.confirmMissingSkill('Docker')
    vi.mocked(generateResume).mockResolvedValueOnce('# Candidate\n- Used **Docker**')
    vi.mocked(extractSkills).mockResolvedValueOnce({
      ...result, resume_score_in_percentage: 100, resume_status: 'Best',
      skills: [{ name: 'Docker', is_available_in_resume: true }],
      total_matching_skills_in_resume: 1, total_missing_skills_in_resume: 0,
      comma_separated_missing_skills: '',
    })
    render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    const score = screen.getByRole('progressbar', { name: 'Resume match score' })
    expect(score).toHaveAttribute('aria-valuenow', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Generate Resume' }))
    expect(await screen.findByText(/Tailored resume match: 100%.*Original match: 0%/)).toBeInTheDocument()
    expect(extractSkills).toHaveBeenCalledWith({
      resume: 'Candidate\nUsed Docker', job_description: 'Docker required', scan_mode: 'ai', scan_keywords: ['Docker'],
    }, vi.mocked(generateResume).mock.calls[0][1])
    expect(screen.getByText(/1 of 1 matched and selected keywords/)).toBeInTheDocument()
    expect(score).toHaveAttribute('aria-valuenow', '100')
    expect(within(screen.getByLabelText('Found skills')).getByText('Docker')).toBeInTheDocument()
    expect(useResumeStore.getState()).toMatchObject({
      resumeText: 'Original experience', confirmedMissingSkills: ['Docker'],
      includeQuantitativeAchievements: false,
    })
  })

  it.each([true, false])('only highlights actual gaps after regeneration (missing: %s)', async (missing) => {
    const store = useResumeStore.getState()
    store.setSelectedScanMode('ai')
    store.setAnalysisResult(result)
    store.setGeneratedResumeSfdt(formattedTextToSfdt('Docker'))
    store.setGeneratedAnalysisResult(result)
    let finishScan!: (value: ExtractSkillsResponse) => void
    vi.mocked(extractSkills).mockReturnValueOnce(new Promise(resolve => { finishScan = resolve }))
    render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate Resume' }))
    expect(screen.getByText('Updating your resume')).toBeVisible()
    expect(screen.queryByLabelText('Missing skills')).not.toBeInTheDocument()
    await screen.findByRole('button', { name: /Checking Match/ })
    expect(screen.getByText('Checking your match')).toBeVisible()
    expect(screen.queryByLabelText('Missing skills')).not.toBeInTheDocument()
    finishScan(missing ? result : {
      ...result, resume_score_in_percentage: 100, comma_separated_missing_skills: '',
      skills: [{ name: 'Docker', is_available_in_resume: true }],
      total_matching_skills_in_resume: 1, total_missing_skills_in_resume: 0,
    })
    await screen.findByRole('button', { name: 'Regenerate Resume' })
    expect(screen.queryByText('Checking your match')).not.toBeInTheDocument()
    const section = screen.queryByRole('region', { name: 'Skills Not Found in Your Resume' })
    if (missing) {
      expect(section).toHaveAttribute('data-highlight', 'true')
      expect(within(screen.getByLabelText('Missing skills')).getByText('Docker')).toBeInTheDocument()
    } else {
      expect(section).not.toBeInTheDocument()
    }
  })

  it('rejects an incomplete generated document before replacing the previous one', async () => {
    const store = useResumeStore.getState()
    store.setSelectedScanMode('ai')
    store.setAnalysisResult(result)
    store.setGeneratedResumeSfdt(formattedTextToSfdt('# Candidate\n## Skills\nDocker'))
    vi.mocked(generateResume).mockResolvedValueOnce('# Candidate\n## Skills\nReact')
    render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate Resume' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Docker')
    expect(screen.queryByText('Updating your resume')).not.toBeInTheDocument()
    expect(useResumeStore.getState().generatedResumeSfdt).toContain('Docker')
    expect(extractSkills).not.toHaveBeenCalled()
  })

  it('keeps the generated resume available when scoring fails and retries without regenerating', async () => {
    useResumeStore.getState().setSelectedScanMode('ai')
    useResumeStore.getState().setAnalysisResult(result)
    vi.mocked(extractSkills).mockRejectedValueOnce(new Error('Timeout'))
    render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Generate Resume' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('score could not be updated')
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Rescan tailored resume' }))
    expect(await screen.findByText(/Tailored resume match: 75%.*Original match: 75%/)).toBeInTheDocument()
    expect(generateResume).toHaveBeenCalledTimes(1)
    expect(extractSkills).toHaveBeenCalledTimes(2)
  })

  it('keeps downloads available during both scoring and generation cooldowns', async () => {
    useResumeStore.getState().setSelectedScanMode('ai')
    useResumeStore.getState().setAnalysisResult(result)
    const limited = { isAxiosError: true, response: { status: 429, data: { retry_after: 20 } } }
    vi.mocked(extractSkills).mockImplementationOnce(async () => {
      checkRateLimit(limited, 'rescore')
      return result
    })
    const view = render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Generate Resume' }))
    expect(await screen.findByText(/You can update its score/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rescan tailored resume' })).toBeDisabled()
    vi.mocked(generateResume).mockImplementationOnce(async () => {
      checkRateLimit(limited, 'generate_resume')
      return ''
    })
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate Resume' }))
    expect(await screen.findByText(/Your changes are safe/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Regenerate Resume' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Preview & Edit Resume' })).toBeEnabled()
    view.unmount()
    const time = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 21000)
    const refreshed = render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Regenerate Resume' })).toBeEnabled()
    refreshed.unmount()
    time.mockRestore()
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

  it('updates coverage after editing the generated text', async () => {
    const store = useResumeStore.getState()
    store.setSelectedScanMode('ai')
    store.setJobDescription('React role')
    store.setAnalysisResult(result)
    store.setGeneratedResumeSfdt(formattedTextToSfdt('Initial draft'))
    store.setGeneratedAnalysisResult(result)
    render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Preview & Edit Resume' }))
    fireEvent.click(screen.getByText('Close edited document'))
    await screen.findByText(/tailored resume is ready/i)
    expect(extractSkills).toHaveBeenCalledWith({
      resume: 'Edited React experience', job_description: 'React role', scan_mode: 'ai', scan_keywords: ['Docker'],
    }, expect.objectContaining({ type: 'AI scan' }))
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

    expect(await screen.findByText(/tailored resume is ready/i)).toBeInTheDocument()
    expect(previewButton).toBeEnabled()
    expect(pdfButton).toBeEnabled()
    expect(wordButton).toBeEnabled()
    expect(useResumeStore.getState().generatedResumeSfdt).toContain('TEST CANDIDATE')
  })

  it('passes original non-catalogue skills and their resume evidence through generation and rescoring', async () => {
    const store = useResumeStore.getState()
    const name = 'Payroll reconciliation'
    const quote = 'Balanced employee pay records.'
    const longSkill = 'Coordinating employee benefits enrollment and facilitating cross-departmental onboarding for international staff'
    store.setResumeText(quote)
    store.setJobDescription(name + ', ' + longSkill)
    store.setSelectedScanMode('ai')
    store.setAnalysisResult({
      ...result,
      skills: [
        { name, is_available_in_resume: true, resume_evidence: [quote] },
        { name: longSkill, is_available_in_resume: false },
      ],
    })
    vi.mocked(generateResume).mockResolvedValueOnce('# Candidate\n## Skills\nPayroll reconciliation, ' + longSkill)
    render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    expect(within(screen.getByLabelText('Found skills')).getByText(name)).toBeInTheDocument()
    expect(within(screen.getByLabelText('Missing skills')).getByText(longSkill)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Generate Resume' }))
    await screen.findByText(/tailored resume is ready/i)
    expect(generateResume).toHaveBeenCalledWith(expect.objectContaining({
      scan_keywords: [name, longSkill],
      scan_evidence: { [name]: [quote] },
      confirmed_missing_skills: [longSkill],
    }), expect.anything())
    expect(extractSkills).toHaveBeenCalledWith(expect.objectContaining({
      scan_keywords: [name, longSkill],
    }), expect.anything())
  })

  it('sends every default selection except skills the user unchecked', async () => {
    useResumeStore.getState().setResumeText('Existing experience')
    useResumeStore.getState().setJobDescription('Docker and Kubernetes')
    useResumeStore.getState().setSelectedScanMode('ai')
    useResumeStore.getState().setAnalysisResult({
      ...result,
      skills: [
        { name: 'Docker', is_available_in_resume: false },
        { name: 'Kubernetes', is_available_in_resume: false },
      ],
    })
    render(<MemoryRouter><ResumeAnalysisPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('checkbox', { name: 'I have Kubernetes' }))

    fireEvent.click(screen.getByRole('button', { name: 'Generate Resume' }))

    await screen.findByText(/tailored resume is ready/i)
    expect(generateResume).toHaveBeenCalledWith(expect.objectContaining({
      confirmed_missing_skills: ['Docker'],
      scan_keywords: ['Docker', 'Kubernetes'],
      scan_evidence: {},
    }), expect.objectContaining({ type: 'Resume generation' }))
  })
})
