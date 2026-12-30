import { describe, expect, it } from 'vitest'
import { formattedTextToSfdt } from './resumeDocumentConversion'
import { createTextPdfBlobFromSfdt, safeResumeFileName } from './resumeExportService'

describe('resumeExportService', () => {
  it('creates a non-empty PDF Blob from generated SFDT', () => {
    const sfdt = formattedTextToSfdt([
      '# Alex Doe',
      'alex@example.com',
      '## Professional Experience',
      '### Software Developer | Acme',
      '- Built reliable APIs and improved response time by 20%.',
    ].join('\n'))

    const blob = createTextPdfBlobFromSfdt(sfdt)

    expect(blob.type).toBe('application/pdf')
    expect(blob.size).toBeGreaterThan(100)
  })

  it('creates a safe PDF base name', () => {
    expect(safeResumeFileName('Alex Doe Resume.docx')).toBe('Alex-Doe-Resume')
  })

  it('tolerates editor-serialized formatting values', () => {
    const sfdt = JSON.stringify({
      sections: [{
        blocks: [{
          paragraphFormat: { textAlignment: 0, afterSpacing: 'auto' },
          inlines: [{ text: 'Edited resume text', characterFormat: { fontSize: '11pt', fontColor: null } }],
        }],
      }],
    })

    expect(createTextPdfBlobFromSfdt(sfdt).size).toBeGreaterThan(100)
  })
})
