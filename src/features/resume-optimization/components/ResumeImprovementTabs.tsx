import { Card } from '../../../components/ui/Card/Card'
import type { ExtractSkillsResponse } from '../../../types/resume'
import { useResumeStore } from '../../../store/resumeStore'
import { AIResumeBuilder } from './AIResumeBuilder'
import { ResumePrompt } from './ResumePrompt'

interface ResumeImprovementTabsProps {
  result: ExtractSkillsResponse
}

export function ResumeImprovementTabs({ result }: ResumeImprovementTabsProps) {
  const selectedScanMode = useResumeStore((state) => state.selectedScanMode)

  return (
    <Card className="improvement-card">
      {selectedScanMode === 'ai' ? (
        <AIResumeBuilder result={result} />
      ) : (
        <ResumePrompt result={result} />
      )}
    </Card>
  )
}
