import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { getMissingSkills, toSkillNames } from '../features/resume-analysis/utils/skillUtils'
import type { ExtractSkillsResponse, ScanMode, UploadedFileMetadata } from '../types/resume'

export const SCAN_CACHE_KEY = 'ats.lastAiScan.v1'

interface ResumeState {
  resumeText: string
  jobDescription: string
  uploadedFileName?: string
  uploadedFileMetadata?: UploadedFileMetadata
  analysisResult?: ExtractSkillsResponse
  generatedAnalysisResult?: ExtractSkillsResponse
  selectedScanMode?: ScanMode
  isScanAnimationVisible: boolean
  includeQuantitativeAchievements: boolean
  confirmedMissingSkills: string[]
  uncheckedSkills: string[]
  generatedResumeSfdt: string
  setResumeText: (resumeText: string) => void
  setJobDescription: (jobDescription: string) => void
  setUploadedFileName: (uploadedFileName?: string) => void
  setUploadedFileMetadata: (metadata?: UploadedFileMetadata) => void
  setAnalysisResult: (analysisResult: ExtractSkillsResponse) => void
  setGeneratedAnalysisResult: (result?: ExtractSkillsResponse) => void
  setSelectedScanMode: (selectedScanMode: ScanMode) => void
  setScanAnimationVisible: (isVisible: boolean) => void
  setIncludeQuantitativeAchievements: (includeQuantitativeAchievements: boolean) => void
  confirmMissingSkill: (skill: string) => void
  unconfirmMissingSkill: (skill: string) => void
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
  generatedAnalysisResult: undefined,
  selectedScanMode: undefined,
  isScanAnimationVisible: false,
  includeQuantitativeAchievements: true,
  confirmedMissingSkills: [],
  uncheckedSkills: [],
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
        set((state) => ({
          analysisResult,
          generatedAnalysisResult: undefined,
          generatedResumeSfdt: '',
          includeQuantitativeAchievements: true,
          uncheckedSkills: [],
          confirmedMissingSkills: state.selectedScanMode === 'ai'
            ? toSkillNames(getMissingSkills(analysisResult.skills)) : [],
        })),
      setGeneratedAnalysisResult: (generatedAnalysisResult) => set((state) => {
        if (!generatedAnalysisResult) return { generatedAnalysisResult }
        const selected = new Set(state.confirmedMissingSkills)
        for (const skill of getMissingSkills(generatedAnalysisResult.skills)) {
          if (!state.uncheckedSkills.includes(skill.name)) selected.add(skill.name)
        }
        return { generatedAnalysisResult, confirmedMissingSkills: [...selected] }
      }),
      setSelectedScanMode: (selectedScanMode) => set({ selectedScanMode }),
      setScanAnimationVisible: (isScanAnimationVisible) => set({ isScanAnimationVisible }),
      setIncludeQuantitativeAchievements: (includeQuantitativeAchievements) =>
        set({ includeQuantitativeAchievements }),
      confirmMissingSkill: (skill) => set((state) => ({
        uncheckedSkills: state.uncheckedSkills.filter(name => name !== skill),
        confirmedMissingSkills: state.confirmedMissingSkills.includes(skill)
          ? state.confirmedMissingSkills
          : [...state.confirmedMissingSkills, skill],
      })),
      setGeneratedResumeSfdt: (generatedResumeSfdt) => set({ generatedResumeSfdt }),
      unconfirmMissingSkill: (skill) => set((state) => ({
        uncheckedSkills: [...new Set([...state.uncheckedSkills, skill])],
        confirmedMissingSkills: state.confirmedMissingSkills.filter(name => name !== skill),
      })),
      resetAnalysis: () =>
        set({
          analysisResult: undefined,
          generatedAnalysisResult: undefined,
          includeQuantitativeAchievements: true,
          confirmedMissingSkills: [],
          uncheckedSkills: [],
          generatedResumeSfdt: '',
        }),
      resetAll: () => {
        try { sessionStorage.removeItem(SCAN_CACHE_KEY) } catch { /* storage disabled */ }
        set({ ...initialState })
      },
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
        generatedAnalysisResult: state.generatedAnalysisResult,
        selectedScanMode: state.selectedScanMode,
        includeQuantitativeAchievements: state.includeQuantitativeAchievements,
        confirmedMissingSkills: state.confirmedMissingSkills,
        uncheckedSkills: state.uncheckedSkills,
        generatedResumeSfdt: state.generatedResumeSfdt,
      }),
    },
  ),
)
