import { newActivity } from '../../../store/aiUsageStore'
import { CircleHelp, Eye, FilePlus2, RefreshCw, Sparkles } from 'lucide-react'
import { ResumeDownloadButtons } from './ResumeDownloadButtons'
import { useMemo, useState } from 'react'
import { CooldownNotice } from '../../../components/CooldownNotice'
import { CooldownError, LimitMessageError, isCoolingDown, useCooldowns } from '../../../services/rateLimits'
import { Button } from '../../../components/ui/Button/Button'
import { Checkbox } from '../../../components/ui/Checkbox/Checkbox'
import { Tooltip } from '../../../components/ui/Tooltip/Tooltip'
import { useResumeStore } from '../../../store/resumeStore'
import { extractSkills } from '../../resume-analysis/api/resumeAnalysisApi'
import type { ExtractSkillsResponse } from '../../../types/resume'
import { generateResume as requestGeneratedResume } from '../api/resumeOptimizationApi'
import { formattedTextToSfdt, missingResumeKeywords, resumePlainText } from '../services/resumeDocumentConversion'
import { downloadDocxFromSfdt, downloadTextPdfFromSfdt, safeResumeFileName } from '../services/resumeExportService'
import { ResumeDocumentEditor } from './ResumeDocumentEditor'

export interface AIResumeBuilderProps {
  result: ExtractSkillsResponse
  onRegenerationChange?: (status: 'idle' | 'pending' | 'saved') => void
}

function ResumeActivityIcon({ scanning }: { scanning: boolean }) {
  return (
    <svg className="resume-activity" aria-hidden="true" width="32" height="32" viewBox="0 0 32 32">
      <rect x="4" y="3" width="21" height="26" rx="3" fill="white" />
      <circle cx="10" cy="9" r="2.5" fill="#b45309" />
      <path d="M15 9h5" stroke="#192750" strokeWidth="2" strokeLinecap="round" />
      <g className={scanning ? undefined : 'resume-activity__lines'} stroke="#263962" strokeWidth="2" strokeLinecap="round">
        <path d="M8 15h13" />
        <path d="M8 19h13" />
        <path d="M8 23h8" />
      </g>
      {scanning
        ? <rect className="resume-activity__scan" x="1" y="4.5" width="28" height="3" rx="1.5" fill="#ffda55" stroke="#923809" />
        : <path className="resume-activity__star" d="M25 0Q26 6 32 7Q26 8 25 14Q24 8 18 7Q24 6 25 0" fill="#ffda55" stroke="#923809" />}
    </svg>
  )
}

export function AIResumeBuilder({ result, onRegenerationChange }: AIResumeBuilderProps) {
  const uploadedFileName = useResumeStore((state) => state.uploadedFileName)
  const resumeText = useResumeStore((state) => state.resumeText)
  const jobDescription = useResumeStore((state) => state.jobDescription)
  const strengthenMeasurableImpact = useResumeStore((state) => state.includeQuantitativeAchievements)
  const setStrengthenMeasurableImpact = useResumeStore((state) => state.setIncludeQuantitativeAchievements)
  const generatedResumeSfdt = useResumeStore((state) => state.generatedResumeSfdt)
  const setGeneratedResumeSfdt = useResumeStore((state) => state.setGeneratedResumeSfdt)
  const original = useResumeStore((state) => state.analysisResult)
  const generatedAnalysis = useResumeStore((state) => state.generatedAnalysisResult)
  const setGeneratedAnalysis = useResumeStore((state) => state.setGeneratedAnalysisResult)
  const [isScoring, setIsScoring] = useState(false)
  const cooldown = useCooldowns()
  const [scoreError, setScoreError] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [isDownloading, setIsDownloading] = useState<'pdf' | 'docx' | null>(null)
  const confirmedMissingSkills = useResumeStore((state) => state.confirmedMissingSkills)
  const [error, setError] = useState('')

  const inventory = (original ?? result).skills
  const scanKeywords = inventory.map(skill => skill.name)
  const isGenerated = generatedResumeSfdt.length > 0
  const requiredKeywords = useMemo(() => inventory
    .filter(skill => skill.is_available_in_resume || confirmedMissingSkills.includes(skill.name))
    .map(skill => skill.name), [inventory, confirmedMissingSkills])
  const missingKeywords = useMemo(() => generatedResumeSfdt
    ? missingResumeKeywords(generatedResumeSfdt, requiredKeywords) : [], [generatedResumeSfdt, requiredKeywords])
  const isBusy = isGenerating || isScoring
  const outputName = safeResumeFileName(uploadedFileName)

  const rescore = async (sfdt: string, activity = newActivity('AI scan')) => {
    setScoreError('')
    setGeneratedAnalysis(undefined)
    if (isCoolingDown('rescore')) return
    setIsScoring(true)
    try {
      const updated = await extractSkills({
        resume: resumePlainText(sfdt),
        job_description: jobDescription,
        scan_mode: 'ai',
        scan_keywords: scanKeywords,
      }, activity)
      const current = useResumeStore.getState()
      if (current.analysisResult === original && current.generatedResumeSfdt === sfdt) {
        setGeneratedAnalysis(updated)
      }
    } catch (caughtError) {
      if (!(caughtError instanceof CooldownError)) {
        const detail = caughtError instanceof LimitMessageError ? caughtError.message : ''
        setScoreError('Your resume was saved, but its score could not be updated. ' + detail)
      }
    } finally {
      setIsScoring(false)
    }
  }

  const saveDocument = (sfdt: string) => {
    if (resumePlainText(sfdt) !== resumePlainText(generatedResumeSfdt)) {
      onRegenerationChange?.('idle')
      setGeneratedAnalysis(undefined)
    }
    setGeneratedResumeSfdt(sfdt)
  }

  const generateResume = async () => {
    if (isGenerated) onRegenerationChange?.('pending')
    setIsGenerating(true)
    setError('')
    try {
      const activity = newActivity('Resume generation')
      const generatedResume = await requestGeneratedResume({
        resume: resumeText,
        job_description: jobDescription,
        include_quantitative_achievements: strengthenMeasurableImpact,
        confirmed_missing_skills: confirmedMissingSkills,
        scan_keywords: scanKeywords,
        scan_evidence: Object.fromEntries(inventory
          .filter(skill => skill.is_available_in_resume)
          .map(skill => [skill.name, skill.resume_evidence ?? []])),
      }, activity)
      if (useResumeStore.getState().analysisResult !== original) return
      const sfdt = formattedTextToSfdt(generatedResume)
      const missing = missingResumeKeywords(sfdt, requiredKeywords)
      if (missing.length) {
        throw new Error('The generated document is missing these keywords. Please regenerate. ' + missing.join(', '))
      }
      setGeneratedResumeSfdt(sfdt)
      void rescore(sfdt, activity)
      if (isGenerated) onRegenerationChange?.('saved')
    } catch (caughtError) {
      if (isGenerated) onRegenerationChange?.('idle')
      if (!(caughtError instanceof CooldownError)) {
        setError(caughtError instanceof Error ? caughtError.message : 'Unable to generate your resume.')
      }
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadResume = async (format: 'pdf' | 'docx') => {
    if (!generatedResumeSfdt) return
    setIsDownloading(format)
    setError('')
    try {
      if (format === 'pdf') await downloadTextPdfFromSfdt(generatedResumeSfdt, outputName)
      else await downloadDocxFromSfdt(generatedResumeSfdt, outputName)
    } catch (caughtError) {
      const detail = caughtError instanceof Error ? ` ${caughtError.message}` : ''
      setError(`Unable to create the ${format.toUpperCase()} file.${detail}`)
    } finally {
      setIsDownloading(null)
    }
  }

  return (
    <section className="ai-builder" aria-labelledby="ai-builder-title" data-analysis-score={result.resume_score_in_percentage}>
      <div className="prompt-tab__intro">
        <span className="prompt-tab__icon" aria-hidden="true"><FilePlus2 size={22} /></span>
        <div>
          <h2 id="ai-builder-title">AI Resume Builder</h2>
          <p>Generate a tailored resume based on the job requirements, your skills, and your actual experience.</p>
        </div>
      </div>

      <div className="prompt-option" aria-hidden={isBusy}>
        <div className="prompt-option__meta">
          <span>Optional enhancement</span>
          <span className="prompt-option__badge">Recommended</span>
        </div>
        <Checkbox
          aria-label="Strengthen measurable impact"
          checked={strengthenMeasurableImpact}
          onChange={(event) => setStrengthenMeasurableImpact(event.target.checked)}
          description="Strengthens supported metrics and flags possible additions for you to verify. It never invents numbers."
          label={
            <span className="quantitative-achievements-label">
              Strengthen measurable impact
              <Tooltip label="Only metrics already present in your resume are retained and emphasized.">
                <span className="quantitative-achievements-help" tabIndex={0}><CircleHelp size={17} /></span>
              </Tooltip>
            </span>
          }
        />
      </div>

      {isBusy && (
        <div className="ai-builder__activity" role="status">
          <ResumeActivityIcon scanning={isScoring} />
          <div>
            <strong>{isScoring ? 'Checking your match' : isGenerated ? 'Updating your resume' : 'Writing your resume'}</strong>
            <p>{isScoring
              ? 'Comparing your new resume with the job requirements…'
              : 'Tailoring your experience and skills to the job description…'}</p>
          </div>
        </div>
      )}

      <div className="ai-builder__actions">
        <Button
          type="button"
          className="ai-builder__generate"
          aria-busy={isBusy}
          icon={isGenerated ? <RefreshCw size={19} /> : <Sparkles size={19} />}
          disabled={cooldown.generate > 0 || isBusy || isDownloading !== null}
          onClick={() => void generateResume()}
        >
          {isGenerating ? 'Generating Resume…' : isScoring ? 'Checking Match…' : isGenerated ? 'Regenerate Resume' : 'Generate Resume'}
        </Button>
        <span className="ai-builder__divider" aria-hidden="true" />
        <Button type="button" variant="ghost" className="ai-builder__preview" icon={<Eye size={19} />} disabled={!isGenerated || isGenerating || isScoring} onClick={() => setIsEditorOpen(true)}>Preview &amp; Edit Resume</Button>
        <ResumeDownloadButtons disabled={!isGenerated || isGenerating} downloading={isDownloading} onDownload={downloadResume} />
      </div>

      <CooldownNotice seconds={cooldown.generate} action="resume generation" />
      <p className="ai-builder__note" aria-live="polite">
        {isBusy ? null : isGenerated ? 'Your tailored resume is ready. Preview and edit it before downloading.'
            : 'Generate your tailored resume to enable editing and downloads.'}
      </p>
      {isGenerated && !isGenerating && requiredKeywords.length > 0 && (
        <p className="ai-builder__note" role="status">
          {requiredKeywords.length - missingKeywords.length} of {requiredKeywords.length} matched and selected keywords found in the document.
          {missingKeywords.length > 0 && <> Missing keywords include {missingKeywords.join(', ')}.</>}
        </p>
      )}
      {isGenerated && !generatedAnalysis && !isScoring && !isGenerating && !isEditorOpen && (
        <div>
          <CooldownNotice seconds={cooldown.rescore} action="rescore" />
          {scoreError && <p role="alert">{scoreError}</p>}
          <Button variant="ghost" type="button" disabled={cooldown.rescore > 0} onClick={() => void rescore(generatedResumeSfdt)}>
            Rescan tailored resume
          </Button>
        </div>
      )}
      {error ? <p className="form-error" role="alert">{error}</p> : null}

      {isEditorOpen && generatedResumeSfdt ? (
        <ResumeDocumentEditor
          sfdt={generatedResumeSfdt}
          fileName={outputName}
          onSave={saveDocument}
          onClose={(latestSfdt) => {
            saveDocument(latestSfdt)
            setIsEditorOpen(false)
            if (!useResumeStore.getState().generatedAnalysisResult) void rescore(latestSfdt)
          }}
        />
      ) : null}
    </section>
  )
}
