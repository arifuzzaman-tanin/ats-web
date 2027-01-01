import { AiUsageSummary } from '../../components/AiUsageSummary'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, LockKeyhole } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { CooldownNotice } from '../../components/CooldownNotice'
import { CooldownError, useCooldowns } from '../../services/rateLimits'
import { Card } from '../../components/ui/Card/Card'
import { useAnalyzeResumeMutation } from '../../features/resume-analysis/hooks/useAnalyzeResumeMutation'
import { JobDescriptionInput } from '../../features/resume-scanner/components/JobDescriptionInput'
import { ResumeInput } from '../../features/resume-scanner/components/ResumeInput'
import { characterCount, JOB_LIMIT, RESUME_LIMIT } from '../../features/resume-scanner/inputLimits'
import {
  ScanOptions,
  type ScanMode,
} from '../../features/resume-scanner/components/ScanOptions'
import {
  resumeScannerSchema,
  resumeSizeError,
  jobSizeError,
  type ResumeScannerFormValues,
} from '../../features/resume-scanner/schemas/resumeScannerSchema'
import { useResumeStore } from '../../store/resumeStore'

export function ResumeScannerPage() {
  const resumeText = useResumeStore((state) => state.resumeText)
  const jobDescription = useResumeStore((state) => state.jobDescription)
  const resetAnalysis = useResumeStore((state) => state.resetAnalysis)
  const setSelectedScanMode = useResumeStore((state) => state.setSelectedScanMode)
  const cooldown = useCooldowns()
  const analyzeMutation = useAnalyzeResumeMutation()
  const [activeScanMode, setActiveScanMode] = useState<ScanMode>()

  const {
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ResumeScannerFormValues>({
    resolver: zodResolver(resumeScannerSchema),
    values: { resumeText, jobDescription },
  })

  useEffect(() => {
    resetAnalysis()
  }, [resetAnalysis])

  useEffect(() => {
    setValue('resumeText', resumeText, { shouldValidate: false })
    setValue('jobDescription', jobDescription, { shouldValidate: false })
  }, [jobDescription, resumeText, setValue])

  const submitScan = (values: ResumeScannerFormValues, mode: ScanMode) => {
    analyzeMutation.mutate({
      resume: values.resumeText,
      job_description: values.jobDescription,
      scan_mode: mode,
    })
  }

  const runScan = (mode: ScanMode) => {
    if (analyzeMutation.isPending || cooldown[mode]) return
    setActiveScanMode(mode)
    setSelectedScanMode(mode)
    void handleSubmit((values) => submitScan(values, mode))()
  }

  const resumeFits = useMemo(() => characterCount(resumeText) <= RESUME_LIMIT, [resumeText])
  const jobFits = useMemo(() => characterCount(jobDescription) <= JOB_LIMIT, [jobDescription])
  const isScanDisabled = !resumeFits || !jobFits || !resumeText.trim() || !jobDescription.trim()

  return (
    <main className="scanner-page">
      <div className="scanner-header">
        <Link className="button button--ghost scanner-home-link" to="/">
          <ArrowLeft size={22} aria-hidden="true" />
          <span>Back to home</span>
        </Link>

        <header className="scanner-header__heading">
          <h1>Check Your Resume Against a Job Description</h1>
          <p>Upload your resume and add the job description to see how well they match.</p>
        </header>
        <AiUsageSummary />
      </div>

      <form
        className="scanner-form"
        onSubmit={handleSubmit((values) => submitScan(values, 'quick'))}
        noValidate
      >
        <Card className="scanner-card">
          <div className="scanner-card__grid" aria-busy={analyzeMutation.isPending}>
            <ResumeInput error={resumeFits ? errors.resumeText?.message : resumeSizeError} />
            <JobDescriptionInput error={jobFits ? errors.jobDescription?.message : jobSizeError} />
          </div>
          <div className="scanner-card__actions">
            <ScanOptions
              disabled={isScanDisabled}
              aiDisabled={cooldown.ai > 0}
              quickDisabled={cooldown.quick > 0}
              isPending={analyzeMutation.isPending}
              activeMode={activeScanMode}
              onScan={runScan}
            />
          </div>
        </Card>

        <CooldownNotice seconds={cooldown.ai} action="AI scan" suggestQuick={!cooldown.quick} />
        <CooldownNotice seconds={cooldown.quick} action="Quick Scan" />
        {analyzeMutation.error && !(analyzeMutation.error instanceof CooldownError) ? (
          <p className="form-error" role="alert">
            {analyzeMutation.error instanceof Error
              ? analyzeMutation.error.message
              : 'Unable to scan resume. Please try again.'}
          </p>
        ) : null}

        <div className="scanner-actions">
          <p className="privacy-note">
            <LockKeyhole size={17} />
            Your files are only used for this scan and are not stored.
          </p>
        </div>
      </form>
    </main>
  )
}
