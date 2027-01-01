import JSZip from 'jszip'
import { describe, expect, it, vi } from 'vitest'
import { extractResumeText, validateResumeFile } from './resumeTextExtractor'

// Mammoth's Node entry point expects a Buffer instead of the browser's ArrayBuffer.
vi.mock('mammoth', async (importOriginal) => {
  const mammoth = await importOriginal<typeof import('mammoth')>()
  return { default: {
    extractRawText: ({ arrayBuffer }: { arrayBuffer: ArrayBuffer }) =>
      mammoth.extractRawText({ buffer: Buffer.from(arrayBuffer) }),
  } }
})

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({ promise: Promise.resolve({
    numPages: 1,
    getPage: async () => ({
      getTextContent: async () => ({ items: [
        { str: 'Alex Example', hasEOL: true },
        { str: '25 King Street', hasEOL: true },
        { str: 'Toronto, ON', hasEOL: true },
        { str: 'alex@example.org', hasEOL: false },
      ] }),
    }),
  }) }),
}))

function file(name: string, data: ArrayBuffer) {
  return Object.assign(new File([], name), { arrayBuffer: async () => data })
}

describe('resume contact extraction', () => {
  it('allows exactly 1 MB and rejects larger files before parsing', async () => {
    const data = new Uint8Array(1024 * 1024)
    expect(() => validateResumeFile(new File([data], 'resume.pdf'))).not.toThrow()
    await expect(extractResumeText(new File([data, 'x'], 'resume.pdf'))).rejects.toThrow('1 MB')
  })

  it('preserves PDF address lines', async () => {
    const text = await extractResumeText(file('resume.pdf', new ArrayBuffer(0)))
    expect(text).toBe('Alex Example\n25 King Street\nToronto, ON\nalex@example.org')
  })

  it('includes Word headers and footers once alongside the body', async () => {
    const archive = new JSZip()
    const xml = (tag: string, text: string) =>
      '<w:' + tag + ' xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:p><w:r><w:t>' + text + '</w:t></w:r></w:p></w:' + tag + '>'
    const body = xml('body', 'Alex Example')
    archive.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' + body + '</w:document>')
    archive.file('word/header1.xml', xml('hdr', 'alex@example.org | 416-555-0100'))
    archive.file('word/header2.xml', xml('hdr', 'alex@example.org | 416-555-0100'))
    archive.file('word/footer1.xml', xml('ftr', '25 King St, Toronto, ON'))
    const data = await archive.generateAsync({ type: 'arraybuffer' })
    const text = await extractResumeText(file('resume.docx', data))
    expect(text.trim()).toBe('alex@example.org | 416-555-0100\n25 King St, Toronto, ON\nAlex Example')
  })
})
