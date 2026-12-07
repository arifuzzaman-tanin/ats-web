import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { ExtractSkillsResponse, ScanMode, UploadedFileMetadata } from '../types/resume'

interface ResumeState {
  resumeText: string
  jobDescription: string
  uploadedFileName?: string
  uploadedFileMetadata?: UploadedFileMetadata
  analysisResult?: ExtractSkillsResponse
  selectedScanMode?: ScanMode
  isScanAnimationVisible: boolean
  includeQuantitativeAchievements: boolean
  generatedResumeSfdt: string
  setResumeText: (resumeText: string) => void
  setJobDescription: (jobDescription: string) => void
  setUploadedFileName: (uploadedFileName?: string) => void
  setUploadedFileMetadata: (metadata?: UploadedFileMetadata) => void
  setAnalysisResult: (analysisResult: ExtractSkillsResponse) => void
  setSelectedScanMode: (selectedScanMode: ScanMode) => void
  setScanAnimationVisible: (isVisible: boolean) => void
  setIncludeQuantitativeAchievements: (includeQuantitativeAchievements: boolean) => void
  setGeneratedResumeSfdt: (generatedResumeSfdt: string) => void
  resetAnalysis: () => void
  resetAll: () => void
}

const initialState = {
  resumeText: '',
  jobDescription: '',
  uploadedFileName: undefined,
  uploadedFileMetadata: undefined,
  analysisResult: undefined,
  selectedScanMode: undefined,
  isScanAnimationVisible: false,
  includeQuantitativeAchievements: true,
  generatedResumeSfdt: '',
}

export const useResumeStore = create<ResumeState>()(
  persist(
    (set) => ({
      ...initialState,
      setResumeText: (resumeText) => set({ resumeText }),
      setJobDescription: (jobDescription) => set({ jobDescription }),
      setUploadedFileName: (uploadedFileName) => set({ uploadedFileName }),
      setUploadedFileMetadata: (uploadedFileMetadata) => set({ uploadedFileMetadata }),
      setAnalysisResult: (analysisResult) =>
        set({ analysisResult, includeQuantitativeAchievements: true }),
      setSelectedScanMode: (selectedScanMode) => set({ selectedScanMode }),
      setScanAnimationVisible: (isScanAnimationVisible) => set({ isScanAnimationVisible }),
      setIncludeQuantitativeAchievements: (includeQuantitativeAchievements) =>
        set({ includeQuantitativeAchievements }),
      setGeneratedResumeSfdt: (generatedResumeSfdt) => set({ generatedResumeSfdt }),
      resetAnalysis: () =>
        set({
          analysisResult: undefined,
          includeQuantitativeAchievements: true,
          generatedResumeSfdt: '',
        }),
      resetAll: () => set({ ...initialState }),
    }),
    {
      name: 'ats-resume-workflow',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        resumeText: state.resumeText,
        jobDescription: state.jobDescription,
        uploadedFileName: state.uploadedFileName,
        uploadedFileMetadata: state.uploadedFileMetadata,
        analysisResult: state.analysisResult,
        selectedScanMode: state.selectedScanMode,
        includeQuantitativeAchievements: state.includeQuantitativeAchievements,
        generatedResumeSfdt: state.generatedResumeSfdt,
      }),
    },
  ),
)
