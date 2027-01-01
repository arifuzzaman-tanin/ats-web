export const MAX_FILE_BYTES = 1024 * 1024
export const RESUME_LIMIT = 20_000
export const JOB_LIMIT = 15_000

// Match Python's len() for Unicode characters, including emoji.
export function characterCount(text: string) {
  return Array.from(text).length
}

export function limitError(label: string, limit: number) {
  return label + ' must be ' + limit.toLocaleString('en-US') + ' characters or fewer.'
}
