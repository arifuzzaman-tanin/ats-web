import { newActivity } from '../../../store/aiUsageStore'
import { CheckCircle2, CircleHelp, Download, Eye, FilePlus2, FileText, LoaderCircle, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { CooldownNotice } from '../../../components/CooldownNotice'
import { CooldownError, LimitMessageError, isCoolingDown, useCooldowns } from '../../../services/rateLimits'
import { Button } from '../../../components/ui/Button/Button'
import { Checkbox } from '../../../components/ui/Checkbox/Checkbox'
import { Tooltip } from '../../../components/ui/Tooltip/Tooltip'
import { useResumeStore } from '../../../store/resumeStore'
import { extractSkills } from '../../resume-analysis/api/resumeAnalysisApi'
import type { ExtractSkillsResponse } from '../../../types/resume'
import { generateResume as requestGeneratedResume } from '../api/resumeOptimizationApi'
import { formattedTextToSfdt, resumePlainText } from '../services/resumeDocumentConversion'
import { downloadDocxFromSfdt, downloadTextPdfFromSfdt, safeResumeFileName } from '../services/resumeExportService'
import { ResumeDocumentEditor } from './ResumeDocumentEditor'

interface AIResumeBuilderProps {
  result: ExtractSkillsResponse
}

export function AIResumeBuilder({ result }: AIResumeBuilderProps) {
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

  const isGenerated = generatedResumeSfdt.length > 0
  const outputName = safeResumeFileName(uploadedFileName)

  const rescore = async (sfdt: string, activity = newActivity('AI scan')) => {
    setScoreError('')
    setGeneratedAnalysis(undefined)
    if (isCoolingDown('ai_scan')) return
    setIsScoring(true)
    try {
      const updated = await extractSkills({
        resume: resumePlainText(sfdt),
        job_description: jobDescription,
        scan_mode: 'ai',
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
      setGeneratedAnalysis(undefined)
    }
    setGeneratedResumeSfdt(sfdt)
  }

  const generateResume = async () => {
    setIsGenerating(true)
    setError('')
    try {
      const activity = newActivity('Resume generation')
      const generatedResume = await requestGeneratedResume({
        resume: resumeText,
        job_description: jobDescription,
        include_quantitative_achievements: strengthenMeasurableImpact,
        confirmed_missing_skills: confirmedMissingSkills,
        scan_keywords: (original ?? result).skills.map(skill => skill.name)
          .filter(name => name.trim() && name.length <= 100),
      }, activity)
      if (useResumeStore.getState().analysisResult !== original) return
      const sfdt = formattedTextToSfdt(generatedResume)
      setGeneratedResumeSfdt(sfdt)
      void rescore(sfdt, activity)
    } catch (caughtError) {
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

      <div className="prompt-option">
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

      <div className="ai-builder__actions">
        <Button
          type="button"
          className="ai-builder__generate"
          icon={isGenerating ? <LoaderCircle className="ai-builder__spinner" size={19} /> : isGenerated ? <CheckCircle2 size={19} /> : <Sparkles size={19} />}
          disabled={cooldown.generate > 0 || isGenerating || isScoring || isDownloading !== null}
          onClick={() => void generateResume()}
        >
          {isGenerating ? 'Generating Resume…' : isGenerated ? 'Regenerate Resume' : 'Generate Resume'}
        </Button>
        <span className="ai-builder__divider" aria-hidden="true" />
        <Button type="button" variant="ghost" icon={<Eye size={19} />} disabled={!isGenerated || isGenerating || isScoring} onClick={() => setIsEditorOpen(true)}>Preview &amp; Edit Resume</Button>
        <Button type="button" variant="ghost" icon={isDownloading === 'pdf' ? <LoaderCircle className="ai-builder__spinner" size={19} /> : <Download size={19} />} disabled={!isGenerated || isGenerating || isDownloading !== null} onClick={() => void downloadResume('pdf')}>Download PDF</Button>
        <Button type="button" variant="ghost" icon={isDownloading === 'docx' ? <LoaderCircle className="ai-builder__spinner" size={19} /> : <FileText size={19} />} disabled={!isGenerated || isGenerating || isDownloading !== null} onClick={() => void downloadResume('docx')}>Download DOCX</Button>
      </div>

      <CooldownNotice seconds={cooldown.generate} action="resume generation" />
      <p className="ai-builder__note" aria-live="polite">
        {isScoring ? 'Checking your tailored resume against the job description…'
          : isGenerated ? 'Your tailored resume is ready. Preview and edit it before downloading.'
            : 'Generate your tailored resume to enable editing and downloads.'}
      </p>
      {isGenerated && !generatedAnalysis && !isScoring && !isGenerating && !isEditorOpen && (
        <div>
          <CooldownNotice seconds={cooldown.ai} action="rescore" />
          {scoreError && <p role="alert">{scoreError}</p>}
          <Button variant="ghost" type="button" disabled={cooldown.ai > 0} onClick={() => void rescore(generatedResumeSfdt)}>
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
