import { FileText, LoaderCircle } from 'lucide-react'
import { Button } from '../../../components/ui/Button/Button'

function PdfIcon() {
  return (
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      <path d="M5 1h9l7 7v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z" />
      <path d="M14 1v5a2 2 0 0 0 2 2h5Z" fill="white" opacity=".6" />
      <text x="11.5" y="18" fill="white" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="8">PDF</text>
    </svg>
  )
}

type Format = 'pdf' | 'docx'

interface ResumeDownloadButtonsProps {
  disabled: boolean
  downloading: Format | null
  onDownload: (format: Format) => Promise<void>
}

export function ResumeDownloadButtons({ disabled, downloading, onDownload }: ResumeDownloadButtonsProps) {
  return (['pdf', 'docx'] as const).map(format => (
    <Button
      key={format}
      type="button"
      variant="ghost"
      className={`ai-builder__${format}`}
      icon={downloading === format
        ? <LoaderCircle className="ai-builder__spinner" size={19} />
        : format === 'pdf' ? <PdfIcon /> : <FileText size={19} />}
      disabled={disabled || downloading !== null}
      onClick={() => void onDownload(format)}
    >
      Download {format.toUpperCase()}
    </Button>
  ))
}
