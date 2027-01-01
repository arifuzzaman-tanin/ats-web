import { FileText, X } from 'lucide-react'
import { JOB_LIMIT } from '../inputLimits'
import { CharacterCounter } from './CharacterCounter'
import { useResumeStore } from '../../../store/resumeStore'

interface JobDescriptionInputProps {
  error?: string
}

export function JobDescriptionInput({ error }: JobDescriptionInputProps) {
  const jobDescription = useResumeStore((state) => state.jobDescription)
  const setJobDescription = useResumeStore((state) => state.setJobDescription)

  return (
    <section className="input-section" aria-labelledby="job-description-title">
      <div className="input-section__heading">
        <span className="input-section__icon input-section__icon--green">
          <FileText size={26} />
        </span>
        <div>
          <h2 id="job-description-title">Job Description</h2>
          <CharacterCounter id="job-limit" value={jobDescription} limit={JOB_LIMIT} />
        </div>
      </div>
      <div className="resume-textarea-shell">
        <textarea
          className="resume-textarea resume-textarea--job"
          value={jobDescription}
          onChange={(event) => setJobDescription(event.target.value)}
          placeholder="Paste the job description here..."
          aria-label="Job description"
          aria-describedby="job-limit"
          aria-invalid={!!error}
        />
        {jobDescription ? (
          <button
            type="button"
            className="resume-textarea__clear"
            aria-label="Clear job description"
            onClick={() => setJobDescription('')}
          >
            <X size={18} strokeWidth={2.3} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {error ? <p className="field-error" role="alert">{error}</p> : null}
    </section>
  )
}
