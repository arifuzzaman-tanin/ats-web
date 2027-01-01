import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../services/apiClient'
import { useResumeStore } from '../../store/resumeStore'
import { ResumeScannerPage } from './ResumeScannerPage'

function renderScanner() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ResumeScannerPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('resume scanner flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useResumeStore.getState().resetAll()
    useResumeStore.getState().setResumeText('Experienced software developer')
    useResumeStore.getState().setJobDescription('Looking for a software developer')
  })

  it('rejects an oversized drop without leaving a scannable resume', async () => {
    renderScanner()
    const file = new File([new Uint8Array(1024 * 1024 + 1)], 'large.pdf')
    fireEvent.drop(screen.getByLabelText('Upload resume file'), {
      dataTransfer: { files: { item: () => file } },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('1 MB')
    expect(screen.queryByText('Resume selected')).toBeNull()
    expect(screen.getByRole('button', { name: /Quick Scan/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Paste text' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('blocks scans when a small file contains too many characters', async () => {
    renderScanner()
    const file = Object.assign(new File(['a'.repeat(20_001)], 'resume.txt'), {
      text: async () => 'a'.repeat(20_001),
    })
    fireEvent.drop(screen.getByLabelText('Upload resume file'), {
      dataTransfer: { files: { item: () => file } },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('20,000 characters')
    expect(screen.getByRole('button', { name: /Quick Scan/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Scan with AI/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Remove uploaded resume' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each([['Resume text', 20_000], ['Job description', 15_000]] as const)(
    'blocks scans until %s fits', (label, limit) => {
    renderScanner()
    fireEvent.click(screen.getByRole('button', { name: 'Paste text' }))
    const field = screen.getByLabelText(label)
    const counter = document.getElementById(field.getAttribute('aria-describedby')!)
    const full = 'a'.repeat(limit)
    fireEvent.change(field, { target: { value: full.slice(0, limit * 0.9 - 1) } })
    expect(counter).not.toHaveAttribute('data-limit')
    fireEvent.change(field, { target: { value: full.slice(0, limit * 0.9) } })
    expect(counter).toHaveAttribute('data-limit', 'warning')
    fireEvent.change(field, { target: { value: full + 'x' } })
    expect(counter).toHaveAttribute('data-limit', 'exceeded')
    expect(screen.getByRole('alert')).toHaveTextContent(limit.toLocaleString('en-US'))
    expect(screen.getByRole('button', { name: /Quick Scan/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Scan with AI/ })).toBeDisabled()
    fireEvent.change(field, { target: { value: full } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: /Quick Scan/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Scan with AI/ })).toBeEnabled()
  })

  it('counts down for AI only and recovers without resubmitting', async () => {
    const post = vi.spyOn(apiClient, 'post').mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 429, headers: { 'retry-after': '30' } },
    })
    renderScanner()
    const ai = screen.getByRole('button', { name: /Scan with AI/ })
    fireEvent.click(ai)
    expect(await screen.findByText(/use Quick Scan now/)).toBeInTheDocument()
    expect(ai).toBeDisabled()
    await waitFor(() => expect(screen.getByRole('button', { name: /Quick Scan/ })).toBeEnabled())
    expect(useResumeStore.getState().resumeText).toBe('Experienced software developer')
    const until = JSON.parse(sessionStorage.getItem('ats.cooldowns')!).ai_scan
    const time = vi.spyOn(Date, 'now').mockReturnValue(until - 1000)
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(screen.getByRole('timer')).toHaveTextContent('1 second')
    time.mockReturnValue(until)
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(ai).toBeEnabled()
    expect(screen.queryByRole('timer')).toBeNull()
    expect(post).toHaveBeenCalledTimes(1)
    time.mockRestore()
  })

  it('offers a link back to the home page', () => {
    renderScanner()

    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
    expect(
      screen.getByText('Upload your resume and add the job description to see how well they match.'),
    ).toBeInTheDocument()
  })

  it.each(['Scan with AI', 'Quick Scan'])('submits with the %s option', async (scanOption) => {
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
    renderScanner()

    fireEvent.click(screen.getByRole('button', { name: new RegExp(scanOption) }))

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/extract_skills', {
        resume: 'Experienced software developer',
        job_description: 'Looking for a software developer',
        scan_mode: scanOption === 'Scan with AI' ? 'ai' : 'quick',
      }),
    )
    expect(useResumeStore.getState().selectedScanMode).toBe(
      scanOption === 'Scan with AI' ? 'ai' : 'quick',
    )
    await waitFor(() =>
      expect(useResumeStore.getState().isScanAnimationVisible).toBe(false),
    )
  })

  it('disables both scan options until both inputs are valid', () => {
    useResumeStore.getState().setJobDescription('')
    renderScanner()

    expect(screen.getByRole('button', { name: /Scan with AI/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Quick Scan/ })).toBeDisabled()
  })

  it('prevents duplicate scans and preserves input after an API error', async () => {
    let rejectRequest: (reason?: unknown) => void = () => undefined
    const post = vi.spyOn(apiClient, 'post').mockImplementationOnce(
      () => new Promise((_resolve, reject) => {
        rejectRequest = reject
      }),
    )
    renderScanner()

    const quickScan = screen.getByRole('button', { name: /Quick Scan/ })
    fireEvent.click(quickScan)

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    expect(quickScan).toBeDisabled()
    fireEvent.click(quickScan)
    expect(post).toHaveBeenCalledTimes(1)

    rejectRequest(new Error('Scan service is unavailable.'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Scan service is unavailable.')
    expect(useResumeStore.getState().isScanAnimationVisible).toBe(false)
    expect(useResumeStore.getState().resumeText).toBe('Experienced software developer')
    expect(useResumeStore.getState().jobDescription).toBe('Looking for a software developer')
  })

  it('clears the pasted resume text and job description independently', () => {
    renderScanner()

    fireEvent.click(screen.getByRole('button', { name: 'Paste text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Clear resume text' }))

    expect(screen.getByLabelText('Resume text')).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Clear resume text' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Job description')).toHaveValue(
      'Looking for a software developer',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Clear job description' }))

    expect(screen.getByLabelText('Job description')).toHaveValue('')
    expect(
      screen.queryByRole('button', { name: 'Clear job description' }),
    ).not.toBeInTheDocument()
  })
})
