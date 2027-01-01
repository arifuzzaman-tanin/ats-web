import { describe, expect, it } from 'vitest'
import { resumeScannerSchema } from './resumeScannerSchema'

describe('resumeScannerSchema', () => {
  it.each([['resumeText', 20_000], ['jobDescription', 15_000]] as const)(
    'counts Unicode characters before trimming %s', (field, limit) => {
    const full = '😀'.repeat(limit)
    const values = { resumeText: 'Resume', jobDescription: 'Job', [field]: full }
    expect(resumeScannerSchema.safeParse(values).success).toBe(true)
    expect(resumeScannerSchema.safeParse({ ...values, [field]: full + ' ' }).success).toBe(false)
  })

  it('requires resume text and job description', () => {
    const result = resumeScannerSchema.safeParse({ resumeText: '', jobDescription: '' })
    expect(result.success).toBe(false)
  })

  it('accepts valid scanner input', () => {
    const result = resumeScannerSchema.safeParse({
      resumeText: 'Experienced React developer',
      jobDescription: 'React and TypeScript role',
    })
    expect(result.success).toBe(true)
  })
})
