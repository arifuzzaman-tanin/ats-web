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
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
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

function finiteNumber(value: unknown, fallback: number) {
  const parsed = Number.parseFloat(String(value))
  return Number.isFinite(parsed) ? parsed : fallback
}

function setFont(pdf: jsPDF, format: SfdtCharacterFormat) {
  const size = Math.min(Math.max(finiteNumber(format.fontSize, 10.5), 8), 36)
  pdf.setFont('helvetica', format.bold ? (format.italic ? 'bolditalic' : 'bold') : (format.italic ? 'italic' : 'normal'))
  pdf.setFontSize(size)
  const color = String(format.fontColor ?? '').replace(/^#/, '').slice(0, 6)
  pdf.setTextColor(/^[0-9a-f]{6}$/i.test(color) ? '#' + color : '#1F2937')
  return size
}

interface Run {
  text: string
  format: SfdtCharacterFormat
  width: number
}

function layoutParagraph(pdf: jsPDF, paragraph: SfdtParagraph, contentWidth: number, metrics?: OffscreenCanvasRenderingContext2D | null) {
  const style = paragraph.paragraphFormat ?? {}
  const bullet = Boolean(style.listFormat && style.listFormat.listId >= 0)
  const indent = bullet ? 18 : 0
  const width = contentWidth - indent
  const lines: Array<{ runs: Run[]; width: number; size: number }> = []
  let line = { runs: [] as Run[], width: 0, size: 0 }
  let space = ''
  const finish = () => {
    if (line.runs.length) lines.push(line)
    line = { runs: [], width: 0, size: 0 }
  }
  for (const inline of paragraph.inlines ?? []) {
    const format = inline.characterFormat ?? {}
    const size = setFont(pdf, format)
    // Arial is metrically compatible with Helvetica. jsPDF's rounded widths accumulate
    // enough error to close up the space before a bold span on a long line.
    if (metrics) metrics.font = `${format.italic ? 'italic' : 'normal'} ${format.bold ? 'bold' : 'normal'} ${size}px Arial`
    const measure = (text: string) => metrics?.measureText(text).width ?? pdf.getTextWidth(text)
    for (const token of (inline.text ?? '').split(/(\s+)/)) {
      if (!token) continue
      if (/^\s/.test(token)) {
        if (token.includes('\n')) finish()
        space = ' '
        continue
      }
      const pieces: string[] = measure(token) > width ? pdf.splitTextToSize(token, width - 6) : [token]
      for (const piece of pieces) {
        if (line.width + measure(space + piece) > width) finish()
        const text = (line.width ? space : '') + piece
        const runWidth = measure(text)
        const previous = line.runs.at(-1)
        if (previous && previous.format === format) {
          previous.text += text
          previous.width += runWidth
        } else {
          line.runs.push({ text, format, width: runWidth })
        }
        line.width += runWidth
        line.size = Math.max(line.size, size)
        space = ''
      }
    }
  }
  finish()
  const before = finiteNumber(style.beforeSpacing, 0)
  const after = lines.length ? finiteNumber(style.afterSpacing, 4) : 5
  const leading = style.lineSpacingType === 'Multiple' ? Math.min(2, Math.max(1, finiteNumber(style.lineSpacing, 1.1))) * 1.1 : 1.21
  const height = lines.reduce((sum, item) => sum + item.size * leading, 0)
  const align = String(style.textAlignment).toLowerCase()
  return { lines, before, after, height, leading, indent, align, keepNext: style.keepWithNext }
}

/** Measure runs using their actual font before wrapping and paginating the resume. */
export function createTextPdfBlobFromSfdt(sfdt: string) {
  const documentModel = parseSfdt(sfdt)
  const pdf = new jsPDF({ unit: 'pt', format: 'letter', compress: true })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const top = 50
  const bottom = pdf.internal.pageSize.getHeight() - top
  const margin = 54
  const width = pageWidth - 2 * margin
  const metrics = typeof OffscreenCanvas === 'undefined' ? undefined : new OffscreenCanvas(1, 1).getContext('2d')
  if (metrics) metrics.fontKerning = 'none'
  let y = top
  const nextPage = () => {
    pdf.addPage()
    y = top
  }
  for (const section of documentModel.sections) {
    const blocks = section.blocks.map(block => layoutParagraph(pdf, block, width, metrics))
    // Avoid sending a single closing bullet to the next page on its own.
    blocks.forEach((block, index) => {
      if (block.indent && blocks[index + 1]?.indent && !blocks[index + 2]?.indent) {
        block.keepNext = true
      }
    })
    blocks.forEach((block, index) => {
      let needed = block.height
      // Keep consecutive headings, role dates and the first short paragraph together.
      for (let i = index; blocks[i]?.keepNext && blocks[i + 1]; i++) {
        const next = blocks[i + 1]
        needed += blocks[i].after + next.before + (next.height > 100
          ? next.lines.slice(0, 2).reduce((sum, item) => sum + item.size * next.leading, 0)
          : next.height)
      }
      if (y > top && needed <= bottom - top && y + block.before + needed > bottom) nextPage()
      if (y > top) y += block.before
      block.lines.forEach((line, lineIndex) => {
        const height = line.size * block.leading
        if (y + height > bottom) nextPage()
        const baseline = y + line.size
        let x = margin + block.indent
        if (block.align === 'center') x = (pageWidth - line.width) / 2
        if (block.align === 'right') x = pageWidth - margin - line.width
        if (block.indent && lineIndex === 0) {
          setFont(pdf, line.runs[0].format)
          pdf.text('•', margin + 6, baseline)
        }
        for (const run of line.runs) {
          setFont(pdf, run.format)
          pdf.text(run.text, x, baseline)
          x += run.width
        }
        y += height
      })
      y += block.after
    })
  }
  return new Blob([pdf.output('arraybuffer')], { type: 'application/pdf' })
}

export async function downloadTextPdfFromSfdt(sfdt: string, fileName: string) {
  const blob = createTextPdfBlobFromSfdt(sfdt)
  if (!blob.size) throw new Error('The generated PDF is empty.')
  downloadBlob(blob, `${fileName}.pdf`)
}
