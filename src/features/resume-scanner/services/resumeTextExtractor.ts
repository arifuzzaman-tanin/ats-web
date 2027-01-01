import mammoth from 'mammoth'
import JSZip from 'jszip'
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'
import { MAX_FILE_BYTES } from '../inputLimits'

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const SUPPORTED_EXTENSIONS = ['pdf', 'docx', 'txt'] as const

export type SupportedResumeExtension = (typeof SUPPORTED_EXTENSIONS)[number]

function getResumeFileExtension(file: File): SupportedResumeExtension | undefined {
  const extension = file.name.split('.').pop()?.toLowerCase()

  if (!extension || !SUPPORTED_EXTENSIONS.includes(extension as SupportedResumeExtension)) {
    return undefined
  }

  return extension as SupportedResumeExtension
}

export function validateResumeFile(file: File): void {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Please upload a resume of 1 MB or less.')
  }
  if (!getResumeFileExtension(file)) {
    throw new Error('Unsupported file. Please upload a PDF, DOCX, or TXT resume.')
  }
}

async function extractPdfText(file: File): Promise<string> {
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pageTexts: string[] = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const textContent = await page.getTextContent()
    const text = textContent.items
      .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
      .join('')
      .replace(/[ \t]+\n/g, '\n')
      .trim()

    if (text) pageTexts.push(text)
  }

  return pageTexts.join('\n\n')
}

async function extractDocxText(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer()
  const { value } = await mammoth.extractRawText({ arrayBuffer })
  // Mammoth reads the document body. Word often stores contact details separately.
  const archive = await JSZip.loadAsync(arrayBuffer)
  const extraLines = new Set<string>()
  for (const part of archive.file(/^word\/(?:header|footer)\d*\.xml$/i)) {
    const xml = new DOMParser().parseFromString(await part.async('string'), 'application/xml')
    for (const paragraph of Array.from(xml.getElementsByTagNameNS('*', 'p'))) {
      const line = Array.from(paragraph.getElementsByTagNameNS('*', '*'))
        .map(node => {
          if (node.localName === 't') return node.textContent
          if (node.localName === 'tab') return ' | '
          if (node.localName === 'br') return '\n'
          return ''
        })
        .join('').trim()
      if (line && !value.includes(line) && !/^(?:page\s*)?\d+(?:\s+of\s+\d+)?$/i.test(line)) {
        extraLines.add(line)
      }
    }
  }
  return [...extraLines, value].join('\n')
}

export async function extractResumeText(file: File): Promise<string> {
  validateResumeFile(file)
  const extension = getResumeFileExtension(file)

  if (file.type.startsWith('text/') || extension === 'txt') {
    return file.text()
  }

  if (extension === 'pdf') {
    return extractPdfText(file)
  }

  if (extension === 'docx') {
    return extractDocxText(file)
  }

  throw new Error('Unsupported file. Please upload a PDF, DOCX, or TXT resume.')
}
