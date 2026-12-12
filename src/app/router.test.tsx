import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { ResumeAnalysisPage } from '../pages/ResumeAnalysisPage/ResumeAnalysisPage'
import { ResumeScannerPage } from '../pages/ResumeScannerPage/ResumeScannerPage'
import { useResumeStore } from '../store/resumeStore'

function TestRoutes() {
  const analysisResult = useResumeStore((state) => state.analysisResult)

  return (
    <Routes>
      <Route path="/" element={<ResumeScannerPage />} />
      <Route path="/analysis" element={analysisResult ? <ResumeAnalysisPage /> : <ResumeScannerPage />} />
    </Routes>
  )
}

describe('analysis routing guard', () => {
  beforeEach(() => {
    useResumeStore.getState().resetAll()
  })

  it('shows scanner when analysis is opened without data', () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/analysis']}>
          <TestRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByText('Check Your Resume Against a Job Description')).toBeInTheDocument()
  })

  it('shows the AI resume builder for real AI scan results', () => {
    useResumeStore.getState().setSelectedScanMode('ai')
    useResumeStore.getState().setAnalysisResult({
      comma_separated_missing_skills: '',
      resume_score_in_percentage: 100,
      resume_status: 'Excellent',
      skills: [],
      total_matching_skills_in_resume: 0,
      total_missing_skills_in_resume: 0,
      total_required_skills_in_job_description: 0,
    })
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/analysis']}>
          <TestRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('heading', { name: 'AI Resume Builder' })).toBeInTheDocument()
    expect(screen.queryByLabelText('AI feature notice')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Build your tailored prompt' })).not.toBeInTheDocument()
  })
})
