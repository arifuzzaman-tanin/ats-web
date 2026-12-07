import { describe, expect, it } from 'vitest'
import { demoResume } from '../mocks/demoResume'
import { formattedTextToSfdt, parseSfdt } from './resumeDocumentConversion'

describe('resumeDocumentConversion', () => {
  it('converts formatted resume text into a multi-section-ready SFDT document', () => {
    const sfdt = formattedTextToSfdt(demoResume)
    const document = parseSfdt(sfdt)
    const blocks = document.sections[0].blocks

    expect(blocks.length).toBeGreaterThan(30)
    expect(blocks[0].paragraphFormat?.styleName).toBe('Title')
    expect(blocks.some((block) => block.paragraphFormat?.styleName === 'Heading 1')).toBe(true)
    expect(blocks.some((block) => block.paragraphFormat?.listFormat?.listId === 0)).toBe(true)
    expect(sfdt).not.toContain('## PROFESSIONAL SUMMARY')
    expect(sfdt).not.toContain('<p>')
  })

  it('preserves inline bold and italic content without Markdown markers', () => {
    const document = parseSfdt(formattedTextToSfdt('## SUMMARY\nBuilt **reliable systems** with *care*.'))
    const inlines = document.sections[0].blocks[1].inlines ?? []

    expect(inlines.some((inline) => inline.text === 'reliable systems' && inline.characterFormat?.bold)).toBe(true)
    expect(inlines.some((inline) => inline.text === 'care' && inline.characterFormat?.italic)).toBe(true)
  })
})
