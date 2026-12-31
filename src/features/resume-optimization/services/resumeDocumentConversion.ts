export interface SfdtCharacterFormat {
  bold?: boolean
  italic?: boolean
  underline?: string
  fontFamily?: string
  fontSize?: number
  fontColor?: string
  highlightColor?: string
}

export interface SfdtInline {
  text?: string
  characterFormat?: SfdtCharacterFormat
}

export interface SfdtParagraph {
  paragraphFormat?: {
    styleName?: string
    textAlignment?: string
    beforeSpacing?: number
    afterSpacing?: number
    lineSpacing?: number
    lineSpacingType?: string
    keepWithNext?: boolean
    keepLinesTogether?: boolean
    widowControl?: boolean
    listFormat?: { listId: number; listLevelNumber: number }
  }
  inlines?: SfdtInline[]
}

export interface ResumeSfdt {
  sections: Array<{
    sectionFormat?: Record<string, unknown>
    blocks: SfdtParagraph[]
  }>
  characterFormat?: SfdtCharacterFormat
  paragraphFormat?: Record<string, unknown>
  styles?: Array<Record<string, unknown>>
  lists?: Array<Record<string, unknown>>
  abstractLists?: Array<Record<string, unknown>>
  defaultTabWidth?: number
  trackChanges?: boolean
  enforcement?: boolean
}

const NORMAL_FONT = 'Arial'
const INK = '#1F2937'
const NAVY = '#152E4B'
const ACCENT = '#155575'
const MUTED = '#43566A'

function parseInlineMarkdown(text: string, baseFormat: SfdtCharacterFormat = {}): SfdtInline[] {
  const cleanText = text.replace(/<([^<>\s]+@[^<>\s]+)>/g, '$1').replace(/<[^>]*>/g, '')
  const tokens: SfdtInline[] = []
  const pattern = /(\*\*[^*]+\*\*|(?<!\w)__[^_]+__(?!\w)|\*[^*]+\*|(?<!\w)_[^_]+_(?!\w))/g
  let cursor = 0

  for (const match of cleanText.matchAll(pattern)) {
    const index = match.index ?? 0
    if (index > cursor) {
      tokens.push({ text: cleanText.slice(cursor, index), characterFormat: { ...baseFormat } })
    }
    const raw = match[0]
    const isBold = raw.startsWith('**') || raw.startsWith('__')
    tokens.push({
      text: raw.slice(isBold ? 2 : 1, isBold ? -2 : -1),
      characterFormat: { ...baseFormat, [isBold ? 'bold' : 'italic']: true },
    })
    cursor = index + raw.length
  }

  if (cursor < cleanText.length) {
    tokens.push({ text: cleanText.slice(cursor), characterFormat: { ...baseFormat } })
  }
  return tokens.length ? tokens : [{ text: cleanText, characterFormat: { ...baseFormat } }]
}

function makeParagraph(
  text: string,
  options: {
    styleName?: string
    alignment?: string
    before?: number
    after?: number
    list?: boolean
    keepNext?: boolean
    format?: SfdtCharacterFormat
  } = {},
): SfdtParagraph {
  return {
    paragraphFormat: {
      styleName: options.styleName ?? 'Normal',
      textAlignment: options.alignment ?? 'Left',
      beforeSpacing: options.before ?? 0,
      afterSpacing: options.after ?? 4,
      lineSpacing: 1.1,
      lineSpacingType: 'Multiple',
      keepWithNext: options.keepNext ?? false,
      keepLinesTogether: Boolean(options.list || options.keepNext),
      widowControl: true,
      ...(options.list ? { listFormat: { listId: 0, listLevelNumber: 0 } } : {}),
    },
    inlines: parseInlineMarkdown(text, { fontFamily: NORMAL_FONT, fontSize: 10.5, fontColor: INK, ...options.format }),
  }
}

/** Converts Markdown-like LLM output into the editor's native SFDT document. */
export function formattedTextToSfdt(formattedText: string): string {
  const blocks: SfdtParagraph[] = []
  const lines = formattedText.split(/\r?\n/).map(line => line.trim())
    .filter(line => line && !/^(?:```(?:markdown|md)?|---+|\*\*\*+)$/i.test(line))
  let inHeader = false
  let skillsSection = false
  let afterEntry = false
  let summary: string[] | undefined

  function finishSummary() {
    if (summary?.length) blocks.push(makeParagraph(summary.join(' '), { after: 4 }))
    summary = undefined
  }

  lines.forEach((sourceLine, index) => {
    const line = sourceLine.trim()
    if (/^#\s+/.test(line) || (index === 0 && /^[\p{L} .’'*-]+$/u.test(line) && line.length < 80 &&
      lines.slice(1, 5).some(next => /@|\d{3}[-. ]\d{4}/.test(next)))) {
      finishSummary()
      inHeader = true
      blocks.push(makeParagraph(line.replace(/^#\s+/, ''), {
        styleName: 'Title',
        alignment: 'Center',
        after: 4,
        keepNext: true,
        format: { bold: true, fontSize: 23, fontColor: NAVY },
      }))
      return
    }
    const heading = line.replace(/^##\s+/, '').replace(/\*\*/g, '').replace(/:$/, '')
    if (/^##\s+/.test(line) || /^(?:(?:professional|career|work|technical|core) )?(summary|experience|skills|education|certifications|projects|competencies)$/i.test(heading)) {
      inHeader = false
      afterEntry = false
      finishSummary()
      if (/^(?:(?:professional|career|executive) )?summary$/i.test(heading)) summary = []
      skillsSection = /skills|competencies|technologies|expertise/i.test(heading)
      blocks.push(makeParagraph(heading.toUpperCase(), {
        styleName: 'Heading 1',
        before: 11,
        after: 5,
        keepNext: true,
        format: { bold: true, fontSize: 11.5, fontColor: ACCENT },
      }))
      return
    }
    if (/^###\s+/.test(line)) {
      inHeader = false
      finishSummary()
      afterEntry = true
      blocks.push(makeParagraph(line.replace(/^###\s+/, ''), {
        styleName: 'Heading 2',
        before: blocks.at(-1)?.paragraphFormat?.styleName === 'Heading 1' ? 0 : 7,
        after: 3,
        keepNext: true,
        format: { bold: true, fontSize: 11.5, fontColor: NAVY },
      }))
      return
    }
    const isBullet = /^[-*•]\s+/.test(line)
    const content = line.replace(/^[-*•]\s+/, '')
    if (summary) {
      summary.push(content)
      return
    }
    const isDate = afterEntry && !isBullet && /\b(?:19|20)\d{2}\b|\bpresent\b/i.test(line)
    afterEntry = false
    if (isDate) {
      blocks.push(makeParagraph(line.replace(/\*\*/g, ''), {
        keepNext: true, after: 4, format: { fontSize: 10, fontColor: MUTED },
      }))
      return
    }
    if (inHeader && !isBullet && line.length < 180) {
      const subtitle = /^\*\*.*\*\*$/.test(line)
      blocks.push(makeParagraph(line, {
        alignment: 'Center', after: 2, keepNext: true,
        format: { fontSize: subtitle ? 12 : 10, fontColor: subtitle ? ACCENT : MUTED },
      }))
      return
    }
    inHeader = false
    if (skillsSection && /^(?:\*\*)?[^:*]{2,42}:(?:\*\*)?\s/.test(content)) {
      const grouped = content.startsWith('**') ? content : content.replace(/^([^:]+:)/, '**$1**')
      blocks.push(makeParagraph(grouped, { after: 4 }))
      return
    }
    // Older generators prepend a list of recovered skills before the named groups.
    if (skillsSection && isBullet && blocks.at(-1)?.paragraphFormat?.styleName === 'Heading 1') {
      blocks.push(makeParagraph('**Additional Skills:** ' + content, { after: 4 }))
      return
    }
    blocks.push(makeParagraph(content, { list: isBullet && !skillsSection, after: 4 }))
  })

  finishSummary()

  const document: ResumeSfdt = {
    sections: [{
      sectionFormat: {
        pageWidth: 612,
        pageHeight: 792,
        leftMargin: 54,
        rightMargin: 54,
        topMargin: 50,
        bottomMargin: 50,
        headerDistance: 24,
        footerDistance: 24,
      },
      blocks,
    }],
    characterFormat: { fontFamily: NORMAL_FONT, fontSize: 10.5, fontColor: INK },
    paragraphFormat: { afterSpacing: 4, lineSpacing: 1.1, lineSpacingType: 'Multiple' },
    defaultTabWidth: 36,
    trackChanges: false,
    enforcement: false,
    lists: [{ listId: 0, abstractListId: 0 }],
    abstractLists: [{
      abstractListId: 0,
      levels: [{
        listLevelPattern: 'Bullet',
        numberFormat: '',
        startAt: 1,
        restartLevel: 0,
        characterFormat: { fontFamily: 'Symbol', fontSize: 10.5 },
        paragraphFormat: { leftIndent: 18, firstLineIndent: -10 },
      }],
    }],
    styles: [
      { name: 'Normal', type: 'Paragraph', characterFormat: { fontFamily: NORMAL_FONT, fontSize: 10.5 }, paragraphFormat: { afterSpacing: 4 } },
      ...['Title', 'Heading 1', 'Heading 2'].map((name, index) => ({
        name, type: 'Paragraph',
        characterFormat: { fontFamily: NORMAL_FONT, fontSize: index ? 11.5 : 23, bold: true, fontColor: index === 1 ? ACCENT : NAVY },
        paragraphFormat: { textAlignment: index ? 'Left' : 'Center', keepWithNext: true },
      })),
    ],
  }

  return JSON.stringify(document)
}

export function parseSfdt(sfdt: string): ResumeSfdt {
  const parsed = JSON.parse(sfdt) as ResumeSfdt
  if (!Array.isArray(parsed.sections)) throw new Error('The resume document is invalid.')
  return parsed
}

export function resumePlainText(sfdt: string): string {
  return parseSfdt(sfdt).sections.flatMap(section => section.blocks)
    .map(block => block.inlines?.map(inline => inline.text ?? '').join('').trim())
    .filter(Boolean)
    .join('\n')
}

/** Check visible editor text, including punctuation in names like C# and C++. */
export function missingResumeKeywords(sfdt: string, keywords: string[]): string[] {
  const text = resumePlainText(sfdt).replace(/\s+/g, ' ')
  return keywords.filter(keyword => {
    const name = keyword.trim().replace(/\s+/g, ' ')
    const literal = name.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&')
    const suffix = /^c$/i.test(name) ? '(?![ -]+sharp\\b)' : ''
    return !new RegExp('(?<![\\p{L}\\p{N}_+#])' + literal + '(?![\\p{L}\\p{N}_+#])' + suffix, 'iu').test(text)
  })
}
