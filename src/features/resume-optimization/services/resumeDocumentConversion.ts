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

const NORMAL_FONT = 'Aptos'

function parseInlineMarkdown(text: string, baseFormat: SfdtCharacterFormat = {}): SfdtInline[] {
  const cleanText = text.replace(/<[^>]*>/g, '')
  const tokens: SfdtInline[] = []
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_)/g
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
    format?: SfdtCharacterFormat
  } = {},
): SfdtParagraph {
  return {
    paragraphFormat: {
      styleName: options.styleName ?? 'Normal',
      textAlignment: options.alignment ?? 'Left',
      beforeSpacing: options.before ?? 0,
      afterSpacing: options.after ?? 4,
      lineSpacing: 1.08,
      lineSpacingType: 'Multiple',
      ...(options.list ? { listFormat: { listId: 0, listLevelNumber: 0 } } : {}),
    },
    inlines: parseInlineMarkdown(text, { fontFamily: NORMAL_FONT, fontSize: 10.5, ...options.format }),
  }
}

/** Converts Markdown-like LLM output into the editor's native SFDT document. */
export function formattedTextToSfdt(formattedText: string): string {
  const blocks: SfdtParagraph[] = []
  const lines = formattedText.replace(/\r\n/g, '\n').trim().split('\n')

  lines.forEach((sourceLine, index) => {
    const line = sourceLine.trim()
    const nextLine = lines[index + 1]?.trim() ?? ''
    if (!line) return

    if (/^#\s+/.test(line)) {
      blocks.push(makeParagraph(line.replace(/^#\s+/, ''), {
        styleName: 'Title',
        alignment: 'Center',
        after: 2,
        format: { bold: true, fontSize: 22, fontColor: '#12315B' },
      }))
      return
    }
    if (/^##\s+/.test(line)) {
      blocks.push(makeParagraph(line.replace(/^##\s+/, ''), {
        styleName: 'Heading 1',
        before: 10,
        after: 5,
        format: { bold: true, fontSize: 12, fontColor: '#12315B' },
      }))
      return
    }
    if (/^###\s+/.test(line)) {
      blocks.push(makeParagraph(line.replace(/^###\s+/, ''), {
        styleName: 'Heading 2',
        before: 7,
        after: 2,
        format: { bold: true, fontSize: 11, fontColor: '#1D4F91' },
      }))
      return
    }
    if (/^[-*•]\s+/.test(line)) {
      blocks.push(makeParagraph(line.replace(/^[-*•]\s+/, ''), { list: true, after: 2 }))
      return
    }

    const isContactLine = index < 5 && /@|linkedin|\(\d{3}\)/i.test(line)
    const isSubtitle = index < 4 && /^\*\*.*\*\*$/.test(line) && !nextLine.startsWith('##')
    blocks.push(makeParagraph(line.replace(/\s{2,}$/g, ''), {
      alignment: isContactLine || isSubtitle ? 'Center' : 'Left',
      after: isContactLine ? 8 : 4,
      format: isSubtitle ? { bold: true, fontSize: 12, fontColor: '#1D4F91' } : undefined,
    }))
  })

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
    characterFormat: { fontFamily: NORMAL_FONT, fontSize: 10.5, fontColor: '#172033' },
    paragraphFormat: { afterSpacing: 4, lineSpacing: 1.08, lineSpacingType: 'Multiple' },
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
      { name: 'Title', type: 'Paragraph', characterFormat: { fontFamily: NORMAL_FONT, fontSize: 22, bold: true }, paragraphFormat: { textAlignment: 'Center', afterSpacing: 2 } },
      { name: 'Heading 1', type: 'Paragraph', characterFormat: { fontFamily: NORMAL_FONT, fontSize: 12, bold: true }, paragraphFormat: { beforeSpacing: 10, afterSpacing: 5 } },
      { name: 'Heading 2', type: 'Paragraph', characterFormat: { fontFamily: NORMAL_FONT, fontSize: 11, bold: true }, paragraphFormat: { beforeSpacing: 7, afterSpacing: 2 } },
    ],
  }

  return JSON.stringify(document)
}

export function parseSfdt(sfdt: string): ResumeSfdt {
  const parsed = JSON.parse(sfdt) as ResumeSfdt
  if (!Array.isArray(parsed.sections)) throw new Error('The resume document is invalid.')
  return parsed
}
