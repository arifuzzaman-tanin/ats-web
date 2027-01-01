import { Card } from '../../../components/ui/Card/Card'
import { useResumeStore } from '../../../store/resumeStore'
import { AIResumeBuilder, type AIResumeBuilderProps } from './AIResumeBuilder'
import { ResumePrompt } from './ResumePrompt'

export function ResumeImprovementTabs(props: AIResumeBuilderProps) {
  const selectedScanMode = useResumeStore((state) => state.selectedScanMode)

  return (
    <Card className="improvement-card">
      {selectedScanMode === 'ai' ? (
        <AIResumeBuilder {...props} />
      ) : (
        <ResumePrompt result={props.result} />
      )}
    </Card>
  )
}
