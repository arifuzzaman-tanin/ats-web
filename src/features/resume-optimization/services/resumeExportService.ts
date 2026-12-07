import {
  DocumentEditor,
  Editor,
  Selection,
  SfdtExport,
  WordExport,
  type DocumentEditorContainerComponent,
} from '@syncfusion/ej2-react-documenteditor'
import { jsPDF } from 'jspdf'
import { parseSfdt, type SfdtCharacterFormat, type SfdtParagraph } from './resumeDocumentConversion'

DocumentEditor.Inject(Editor, Selection, SfdtExport, WordExport)

export function safeResumeFileName(fileName?: string) {
  const base = fileName?.replace(/\.[^.]+$/, '').trim() || 'tailored-resume'
  return base.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-+|-+$/g, '') || 'tailored-resume'
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

export async function downloadDocxFromEditor(
  container: DocumentEditorContainerComponent,
  fileName: string,
) {
  const blob = await container.documentEditor.saveAsBlob('Docx')
  downloadBlob(blob, `${fileName}.docx`)
}

/** Exports saved SFDT even when the full-screen editor is closed. */
export async function downloadDocxFromSfdt(sfdt: string, fileName: string) {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-10000px;top:-10000px;width:816px;height:1056px;'
  document.body.appendChild(host)
  const editor = new DocumentEditor({
    isReadOnly: false,
    enableEditor: true,
    enableSelection: true,
    enableSfdtExport: true,
    enableWordExport: true,
  })
  try {
    editor.appendTo(host)
    editor.open(sfdt)
    const blob = await editor.saveAsBlob('Docx')
    downloadBlob(blob, `${fileName}.docx`)
  } finally {
    editor.destroy()
    host.remove()
  }
}

function paragraphText(paragraph: SfdtParagraph) {
  return (paragraph.inlines ?? []).map((inline) => inline.text ?? '').join('')
}

function dominantFormat(paragraph: SfdtParagraph): SfdtCharacterFormat {
  return paragraph.inlines?.find((inline) => inline.characterFormat)?.characterFormat ?? {}
}

/** Creates a searchable, selectable PDF from the latest serialized editor document. */
export async function downloadTextPdfFromSfdt(sfdt: string, fileName: string) {
  const documentModel = parseSfdt(sfdt)
  const pdf = new jsPDF({ unit: 'pt', format: 'letter', compress: true })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 54
  const contentWidth = pageWidth - margin * 2
  let y = margin

  const ensureSpace = (height: number) => {
    if (y + height <= pageHeight - margin) return
    pdf.addPage()
    y = margin
  }

  for (const section of documentModel.sections) {
    for (const paragraph of section.blocks ?? []) {
      const rawText = paragraphText(paragraph).trim()
      if (!rawText) {
        y += 5
        continue
      }
      const format = dominantFormat(paragraph)
      const paragraphFormat = paragraph.paragraphFormat ?? {}
      const fontSize = Math.min(Math.max(format.fontSize ?? 10.5, 8), 24)
      const lineHeight = fontSize * 1.32
      const isList = Boolean(paragraphFormat.listFormat)
      const text = `${isList ? '•  ' : ''}${rawText}`
      const left = margin + (isList ? 10 : 0)
      const width = contentWidth - (isList ? 10 : 0)
      const lines = pdf.splitTextToSize(text, width) as string[]
      const blockHeight = lines.length * lineHeight + (paragraphFormat.afterSpacing ?? 4)
      ensureSpace(blockHeight)

      pdf.setFont('helvetica', format.bold ? (format.italic ? 'bolditalic' : 'bold') : (format.italic ? 'italic' : 'normal'))
      pdf.setFontSize(fontSize)
      const color = (format.fontColor ?? '#172033').replace('#', '')
      if (/^[0-9a-f]{6}$/i.test(color)) {
        pdf.setTextColor(Number.parseInt(color.slice(0, 2), 16), Number.parseInt(color.slice(2, 4), 16), Number.parseInt(color.slice(4, 6), 16))
      }
      const alignment = paragraphFormat.textAlignment?.toLowerCase()
      if (alignment === 'center') {
        lines.forEach((line, lineIndex) => pdf.text(line, pageWidth / 2, y + lineIndex * lineHeight, { align: 'center' }))
      } else if (alignment === 'right') {
        lines.forEach((line, lineIndex) => pdf.text(line, pageWidth - margin, y + lineIndex * lineHeight, { align: 'right' }))
      } else {
        pdf.text(lines, left, y)
      }
      y += blockHeight
    }
  }

  pdf.save(`${fileName}.pdf`)
}
