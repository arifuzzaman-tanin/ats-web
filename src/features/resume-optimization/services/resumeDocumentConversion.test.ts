import { describe, expect, it } from 'vitest'
import { demoResume } from '../mocks/demoResume'
import { formattedTextToSfdt, missingResumeKeywords, parseSfdt, resumePlainText } from './resumeDocumentConversion'

describe('resumeDocumentConversion', () => {
  it('checks searchable words and punctuation after formatting', () => {
    const sfdt = formattedTextToSfdt('# Test\n## Skills\n**Tools:** C#, C++, JavaScript, Amazon Web Services, Problem solving, Payroll reconciliation')
    expect(missingResumeKeywords(sfdt, [
      'Java', 'C', 'C#', 'C++', 'JavaScript', 'AWS', 'problem-solving', 'Payroll reconciliation',
    ])).toEqual(['Java', 'C', 'AWS', 'problem-solving'])
  })

  it('groups multiline contacts, skill labels, role headings and dates for export', () => {
    const sfdt = formattedTextToSfdt([
      '# Alex Example', '416-555-0100 | alex@example.org', '25 King Street', 'Toronto, ON',
      '## Skills', '- Languages: Python, SQL', '## Experience', '### Developer, Example Inc.',
      '**Toronto, ON | 2020 - Present**', '- Built **Python** services.',
    ].join('\n'))
    const blocks = parseSfdt(sfdt).sections[0].blocks
    for (const block of blocks.slice(0, 4)) {
      expect(block.paragraphFormat).toMatchObject({ textAlignment: 'Center', keepWithNext: true })
    }
    expect(blocks[5].inlines?.[0].characterFormat?.bold).toBe(true)
    expect(blocks[5].inlines?.[1].characterFormat?.bold).toBeFalsy()
    expect(blocks[5].paragraphFormat?.listFormat).toBeUndefined()
    for (const block of blocks.slice(6, 9)) expect(block.paragraphFormat?.keepWithNext).toBe(true)
    expect(blocks[9].paragraphFormat?.keepLinesTogether).toBe(true)
    expect(blocks[9].paragraphFormat?.listFormat?.listId).toBe(0)
  })

  it.each(['-', '*', '\u2022'])('formats recovered skills marked with %s without a bullet', marker => {
    const sfdt = formattedTextToSfdt([
      '## Technical Skills', marker + ' cloud development, coaching, code quality',
      '**Backend:** C#, .NET', '## Professional Experience', '- Built APIs.',
    ].join('\n'))
    const blocks = parseSfdt(sfdt).sections[0].blocks
    expect(resumePlainText(sfdt)).toContain('Additional Skills: cloud development, coaching, code quality')
    expect(blocks[1].inlines?.[0].characterFormat?.bold).toBe(true)
    for (const block of blocks.slice(1, 3)) expect(block.paragraphFormat?.listFormat).toBeUndefined()
    expect(blocks[4].paragraphFormat?.listFormat?.listId).toBe(0)
  })

  it('joins summary bullets into one paragraph and keeps experience bullets', () => {
    const sfdt = formattedTextToSfdt([
      '## Professional Summary', '- Experienced **customer service** representative.',
      '\u2022 Brings strong communication skills.', '## Professional Experience', '- Assisted clients.',
    ].join('\n'))
    const blocks = parseSfdt(sfdt).sections[0].blocks
    expect(blocks).toHaveLength(4)
    expect(resumePlainText(sfdt)).toContain('Experienced customer service representative. Brings strong communication skills.')
    expect(blocks[1].paragraphFormat?.listFormat).toBeUndefined()
    expect(blocks[1].inlines?.some(run => run.text === 'customer service' && run.characterFormat?.bold)).toBe(true)
    expect(blocks[3].paragraphFormat?.listFormat?.listId).toBe(0)
  })

  it('keeps a trailing summary with a plain heading', () => {
    const sfdt = formattedTextToSfdt('PROFESSIONAL SUMMARY\n* First sentence.\nSecond sentence.')
    expect(resumePlainText(sfdt)).toBe('PROFESSIONAL SUMMARY\nFirst sentence. Second sentence.')
  })

  it('preserves phone, address and email underscores in the generated document', () => {
    const contact = '+1 (416) 555-0100 | alex_test_dev+jobs@example.org\n25 King St, Toronto, ON'
    expect(resumePlainText(formattedTextToSfdt('# Alex\n' + contact))).toBe('Alex\n' + contact)
  })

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
