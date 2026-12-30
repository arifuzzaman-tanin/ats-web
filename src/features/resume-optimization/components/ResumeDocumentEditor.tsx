import {
  DocumentEditorContainerComponent,
  Ribbon,
  Toolbar,
} from '@syncfusion/ej2-react-documenteditor'
import { Check, Download, FileText, LoaderCircle, Save, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../components/ui/Button/Button'
import {
  downloadDocxFromEditor,
  downloadTextPdfFromSfdt,
} from '../services/resumeExportService'

DocumentEditorContainerComponent.Inject(Toolbar, Ribbon)

interface ResumeDocumentEditorProps {
  sfdt: string
  fileName: string
  onSave: (sfdt: string) => void
  onClose: (sfdt: string) => void
}

export function ResumeDocumentEditor({ sfdt, fileName, onSave, onClose }: ResumeDocumentEditorProps) {
  const editorRef = useRef<DocumentEditorContainerComponent>(null)
  const latestSfdt = useRef(sfdt)
  const hasOpened = useRef(false)
  const [isReady, setIsReady] = useState(false)
  const [isExporting, setIsExporting] = useState<'pdf' | 'docx' | null>(null)
  const [status, setStatus] = useState('Loading document editor…')
  const [error, setError] = useState('')

  const serialize = () => {
    const editor = editorRef.current?.documentEditor
    if (!editor || !isReady) return latestSfdt.current
    latestSfdt.current = editor.serialize()
    return latestSfdt.current
  }

  const closeEditor = () => onClose(serialize())

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose(latestSfdt.current)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  useEffect(() => {
    document.body.classList.add('has-resume-editor')
    return () => document.body.classList.remove('has-resume-editor')
  }, [])

  const handleCreated = () => {
    if (hasOpened.current) return
    hasOpened.current = true
    try {
      const editor = editorRef.current?.documentEditor
      if (!editor) throw new Error('The document editor could not be initialized.')
      editor.setProperties({ enableWordExport: true, enableSfdtExport: true, documentName: fileName,
        documentEditorSettings: { optimizeSfdt: false } })
      editor.open(sfdt)
      editor.zoomFactor = 0.9
      setIsReady(true)
      setStatus('Ready')
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Unable to open the resume document.')
      setStatus('Document unavailable')
    }
  }

  const handleContentChange = () => {
    latestSfdt.current = editorRef.current?.documentEditor.serialize() ?? latestSfdt.current
    setStatus('Unsaved changes')
  }

  const handleSave = () => {
    try {
      const current = serialize()
      onSave(current)
      setStatus('Changes saved')
      setError('')
    } catch {
      setError('Unable to save your changes. Please try again.')
    }
  }

  const handleDownload = async (format: 'pdf' | 'docx') => {
    if (!editorRef.current || !isReady) return
    setIsExporting(format)
    setError('')
    try {
      const current = serialize()
      onSave(current)
      if (format === 'docx') {
        await downloadDocxFromEditor(editorRef.current, fileName)
      } else {
        await downloadTextPdfFromSfdt(current, fileName)
      }
      setStatus(`${format.toUpperCase()} downloaded`)
    } catch (caughtError) {
      const detail = caughtError instanceof Error ? ` ${caughtError.message}` : ''
      setError(`Unable to create the ${format.toUpperCase()} file.${detail}`)
    } finally {
      setIsExporting(null)
    }
  }

  return (
    <div
      className="resume-editor"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeEditor()
      }}
    >
      <section className="resume-editor__dialog" role="dialog" aria-modal="true" aria-labelledby="resume-editor-title">
        <header className="resume-editor__header">
          <div>
            <span className="resume-editor__eyebrow">Editable Word document</span>
            <h3 id="resume-editor-title">Preview &amp; Edit Resume</h3>
          </div>
          <div className="resume-editor__header-status" aria-live="polite">
            {status === 'Changes saved' ? <Check size={15} /> : null}
            <span>{status}</span>
          </div>
          <button type="button" className="resume-editor__close" aria-label="Close resume editor" onClick={closeEditor}>
            <X size={21} />
          </button>
        </header>

        <div className="resume-editor__workspace" aria-busy={!isReady}>
          {!isReady && !error ? (
            <div className="resume-editor__loading"><LoaderCircle size={24} /> Loading your resume…</div>
          ) : null}
          <DocumentEditorContainerComponent
            id="resume-document-editor"
            ref={editorRef}
            created={handleCreated}
            contentChange={handleContentChange}
            enableToolbar
            toolbarMode="Ribbon"
            ribbonLayout="Simplified"
            enableLocalPaste
            showPropertiesPane={false}
            height="100%"
            documentEditorSettings={{
              showRuler: true,
              showNavigationPane: false,
              fontFamilies: ['Aptos', 'Arial', 'Calibri', 'Georgia', 'Times New Roman', 'Verdana'],
            }}
          />
        </div>

        <footer className="resume-editor__footer">
          <div className="resume-editor__footer-message" aria-live="assertive">
            {error ? <span className="form-error" role="alert">{error}</span> : <span>Edits are preserved when you close this window.</span>}
          </div>
          <div className="resume-editor__footer-actions">
            <Button type="button" icon={<Save size={17} />} disabled={!isReady} onClick={handleSave}>Save Changes</Button>
            <Button type="button" variant="ghost" icon={isExporting === 'pdf' ? <LoaderCircle className="ai-builder__spinner" size={17} /> : <Download size={17} />} disabled={!isReady || isExporting !== null} onClick={() => void handleDownload('pdf')}>Download PDF</Button>
            <Button type="button" variant="ghost" icon={isExporting === 'docx' ? <LoaderCircle className="ai-builder__spinner" size={17} /> : <FileText size={17} />} disabled={!isReady || isExporting !== null} onClick={() => void handleDownload('docx')}>Download DOCX</Button>
            <Button type="button" variant="ghost" onClick={closeEditor}>Close</Button>
          </div>
        </footer>
      </section>
    </div>
  )
}
