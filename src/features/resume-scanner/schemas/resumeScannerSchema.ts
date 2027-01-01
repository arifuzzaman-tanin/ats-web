import { z } from 'zod'
import { characterCount, JOB_LIMIT, limitError, RESUME_LIMIT } from '../inputLimits'

export const resumeSizeError = limitError('Resume', RESUME_LIMIT)
export const jobSizeError = limitError('Job description', JOB_LIMIT)

export const resumeScannerSchema = z.object({
  resumeText: z.string().refine(text => characterCount(text) <= RESUME_LIMIT, resumeSizeError)
    .pipe(z.string().trim().min(1, 'Please add your resume text.')),
  jobDescription: z.string().refine(text => characterCount(text) <= JOB_LIMIT, jobSizeError)
    .pipe(z.string().trim().min(1, 'Please paste the job description.')),
})

export type ResumeScannerFormValues = z.infer<typeof resumeScannerSchema>
