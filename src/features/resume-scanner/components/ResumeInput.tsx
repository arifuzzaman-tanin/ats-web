import { FileText } from 'lucide-react'
import { useState } from 'react'
import { useResumeStore } from '../../../store/resumeStore'
import type { ResumeInputMode } from '../../../types/resume'
import { RESUME_LIMIT } from '../inputLimits'
import { CharacterCounter } from './CharacterCounter'
import { extractResumeText } from '../services/resumeTextExtractor'
import { ResumeInputToggle } from './ResumeInputToggle'
import { ResumeTextInput } from './ResumeTextInput'
import { ResumeUpload } from './ResumeUpload'

interface ResumeInputProps {
  error?: string
}

export function ResumeInput({ error }: ResumeInputProps) {
  const [mode, setMode] = useState<ResumeInputMode>('upload')
  const [fileError, setFileError] = useState('')
  const resumeText = useResumeStore((state) => state.resumeText)
  const uploadedFileName = useResumeStore((state) => state.uploadedFileName)
  const setResumeText = useResumeStore((state) => state.setResumeText)
  const setUploadedFileName = useResumeStore((state) => state.setUploadedFileName)
  const setUploadedFileMetadata = useResumeStore((state) => state.setUploadedFileMetadata)

  const handleFileSelect = async (file: File) => {
    handleClearFile()
    setUploadedFileName(file.name)
    setUploadedFileMetadata({ name: file.name, size: file.size, type: file.type })

    try {
      const text = await extractResumeText(file)
      setResumeText(text)
    } catch (caughtError) {
      handleClearFile()
      setFileError(caughtError instanceof Error ? caughtError.message : 'Unable to read file.')
    }
  }

  const handleClearFile = () => {
    setFileError('')
    setUploadedFileName(undefined)
    setUploadedFileMetadata(undefined)
    setResumeText('')
  }

  return (
    <section className="input-section" aria-labelledby="resume-input-title">
      <div className="input-section__heading">
        <span className="input-section__icon input-section__icon--blue">
          <FileText size={26} />
        </span>
        <div>
          <h2 id="resume-input-title">Your Resume</h2>
          {mode === 'upload' && !uploadedFileName ? (
            <small id="resume-limit">1 MB max &middot; {RESUME_LIMIT.toLocaleString('en-US')} characters</small>
          ) : (
            <CharacterCounter id="resume-limit" value={resumeText} limit={RESUME_LIMIT} />
          )}
        </div>
      </div>
      <div className="resume-input-shell">
        {mode === 'upload' ? (
          <ResumeUpload
            fileName={uploadedFileName}
            onFileSelect={handleFileSelect}
            onClearFile={handleClearFile}
          />
        ) : (
          <ResumeTextInput invalid={!!error} value={resumeText} onChange={setResumeText} />
        )}
        {uploadedFileName ? null : (
          <ResumeInputToggle mode={mode} onChange={(next) => {
            setFileError('')
            setMode(next)
          }} />
        )}
      </div>
      {fileError || error ? <p className="field-error" role="alert">{fileError || error}</p> : null}
    </section>
  )
}
