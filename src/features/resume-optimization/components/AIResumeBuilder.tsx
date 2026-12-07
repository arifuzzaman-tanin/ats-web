import { CheckCircle2, CircleHelp, Download, Eye, FilePlus2, FileText, LoaderCircle, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../components/ui/Button/Button'
import { Checkbox } from '../../../components/ui/Checkbox/Checkbox'
import { Tooltip } from '../../../components/ui/Tooltip/Tooltip'
import { useResumeStore } from '../../../store/resumeStore'
import type { ExtractSkillsResponse } from '../../../types/resume'
import { demoResume } from '../mocks/demoResume'
import { formattedTextToSfdt } from '../services/resumeDocumentConversion'
import { downloadDocxFromSfdt, downloadTextPdfFromSfdt, safeResumeFileName } from '../services/resumeExportService'
import { ResumeDocumentEditor } from './ResumeDocumentEditor'

interface AIResumeBuilderProps {
  result: ExtractSkillsResponse
}

export function AIResumeBuilder({ result }: AIResumeBuilderProps) {
  const uploadedFileName = useResumeStore((state) => state.uploadedFileName)
  const strengthenMeasurableImpact = useResumeStore((state) => state.includeQuantitativeAchievements)
  const setStrengthenMeasurableImpact = useResumeStore((state) => state.setIncludeQuantitativeAchievements)
  const generatedResumeSfdt = useResumeStore((state) => state.generatedResumeSfdt)
  const setGeneratedResumeSfdt = useResumeStore((state) => state.setGeneratedResumeSfdt)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [isDownloading, setIsDownloading] = useState<'pdf' | 'docx' | null>(null)
  const [error, setError] = useState('')

  const isGenerated = generatedResumeSfdt.length > 0
  const outputName = safeResumeFileName(uploadedFileName)

  const generateResume = async () => {
    setIsGenerating(true)
    setError('')
    try {
      // Demo-only source. Later, pass the existing LLM response to the same converter.
      await new Promise((resolve) => window.setTimeout(resolve, 450))
      setGeneratedResumeSfdt(formattedTextToSfdt(demoResume))
    } catch {
      setError('Unable to prepare the demo resume. Please try again.')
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
    } catch {
      setError(`Unable to create the ${format.toUpperCase()} file. Please try again.`)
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
          disabled={isGenerating || isDownloading !== null}
          onClick={() => void generateResume()}
        >
          {isGenerating ? 'Generating Resume…' : isGenerated ? 'Regenerate Demo Resume' : 'Generate Resume'}
        </Button>
        <span className="ai-builder__divider" aria-hidden="true" />
        <Button type="button" variant="ghost" icon={<Eye size={19} />} disabled={!isGenerated || isGenerating} onClick={() => setIsEditorOpen(true)}>Preview &amp; Edit Resume</Button>
        <Button type="button" variant="ghost" icon={isDownloading === 'pdf' ? <LoaderCircle className="ai-builder__spinner" size={19} /> : <Download size={19} />} disabled={!isGenerated || isGenerating || isDownloading !== null} onClick={() => void downloadResume('pdf')}>Download PDF</Button>
        <Button type="button" variant="ghost" icon={isDownloading === 'docx' ? <LoaderCircle className="ai-builder__spinner" size={19} /> : <FileText size={19} />} disabled={!isGenerated || isGenerating || isDownloading !== null} onClick={() => void downloadResume('docx')}>Download DOCX</Button>
      </div>

      <p className="ai-builder__note" aria-live="polite">
        {isGenerated ? 'Your demo resume is ready. Preview and edit it before downloading.' : 'Generate the demo resume to enable editing and downloads. No LLM request will be made.'}
      </p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}

      {isEditorOpen && generatedResumeSfdt ? (
        <ResumeDocumentEditor
          sfdt={generatedResumeSfdt}
          fileName={outputName}
          onSave={setGeneratedResumeSfdt}
          onClose={(latestSfdt) => {
            setGeneratedResumeSfdt(latestSfdt)
            setIsEditorOpen(false)
          }}
        />
      ) : null}
    </section>
  )
}
