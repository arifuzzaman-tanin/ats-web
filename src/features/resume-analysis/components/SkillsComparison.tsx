import { Check, CircleAlert, Copy, ListChecks, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { Tooltip } from '../../../components/ui/Tooltip/Tooltip'
import { useResumeStore } from '../../../store/resumeStore'
import type { ExtractSkillsResponse, ResumeSkill } from '../../../types/resume'
import { getFoundSkills, getMissingSkills, skillLabel } from '../utils/skillUtils'

interface SkillsComparisonProps {
  result: ExtractSkillsResponse
  missingSkillsDisplay?: 'normal' | 'hidden' | 'highlight'
}

type CopyGroup = 'missing' | 'found'

function SkillRows({
  skills,
  available,
  label,
  onDismiss,
}: {
  skills: ResumeSkill[]
  available: boolean
  label: string
  onDismiss?: (skill: string) => void
}) {
  const [copiedSkill, setCopiedSkill] = useState<string | null>(null)
  const isAi = useResumeStore(state => state.selectedScanMode === 'ai')
  const confirmed = useResumeStore(state => state.confirmedMissingSkills)
  const unconfirm = useResumeStore(state => state.unconfirmMissingSkill)

  const copySkill = async (skillName: string) => {
    await navigator.clipboard.writeText(skillName)
    setCopiedSkill(skillName)
    window.setTimeout(() => setCopiedSkill(null), 1500)
  }

  return (
    <ul className="skill-list" aria-label={label} tabIndex={0}>
      {skills.map((skill) => (
        <li
          className="skill-list__item"
          key={`${skill.name}-${available ? 'found' : 'missing'}`}
        >
          <span className={`skill-list__marker skill-list__marker--${available ? 'matched' : 'missing'}`}>
            {available ? <Check size={15} /> : <CircleAlert size={15} />}
          </span>
          <span className="skill-list__name">
            <span>{skillLabel(skill, isAi)}</span>
            {isAi && skill.display_phrase && skill.display_phrase !== skill.name && (
              <small className="skill-list__requirement">Job wording · {skill.display_phrase}</small>
            )}
          </span>
          <span className="skill-list__actions">
            <Tooltip label={copiedSkill === skillLabel(skill, isAi) ? 'Copied' : `Copy ${skillLabel(skill, isAi)}`}>
              <button
                type="button"
                className={`icon-action skill-row-copy${copiedSkill === skillLabel(skill, isAi) ? ' is-copied' : ''}`}
                aria-label={`Copy ${skillLabel(skill, isAi)}`}
                onClick={() => void copySkill(skillLabel(skill, isAi))}
              >
                {copiedSkill === skillLabel(skill, isAi) ? (
                  <>
                    <Check size={17} />
                    <span className="visually-hidden">Copied</span>
                  </>
                ) : (
                  <Copy size={17} />
                )}
              </button>
            </Tooltip>
            {onDismiss && isAi ? (
              <label className="skill-confirm">
                <input type="checkbox" aria-label={`I have ${skill.name}`}
                  checked={confirmed.includes(skill.name)}
                  onChange={event => event.target.checked ? onDismiss(skill.name) : unconfirm(skill.name)}
                />
                I have this
              </label>
            ) : onDismiss ? (
              <Tooltip label={`I have ${skill.name}`}>
                <button
                  type="button"
                  className="icon-action skill-row-dismiss"
                  aria-label={`Remove ${skill.name} from missing skills`}
                  onClick={() => onDismiss(skill.name)}
                >
                  <X size={17} />
                </button>
              </Tooltip>
            ) : null}
          </span>
        </li>
      ))}
      {skills.length === 0 ? <li className="skill-list__empty">No skills in this group.</li> : null}
    </ul>
  )
}

export function SkillsComparison({ result, missingSkillsDisplay = 'normal' }: SkillsComparisonProps) {
  const [copiedGroup, setCopiedGroup] = useState<CopyGroup | null>(null)
  const confirmedMissingSkills = useResumeStore((state) => state.confirmedMissingSkills)
  const confirmMissingSkill = useResumeStore((state) => state.confirmMissingSkill)
  const isAi = useResumeStore(state => state.selectedScanMode === 'ai')
  const missingSkills = getMissingSkills(result.skills)
    .filter((skill) => isAi || !confirmedMissingSkills.includes(skill.name))
  const hasMissingSkills = missingSkillsDisplay !== 'hidden' && missingSkills.length > 0
  const foundSkills = getFoundSkills(result.skills)

  const copySkills = async (group: CopyGroup, skills: ResumeSkill[]) => {
    await navigator.clipboard.writeText(skills.map(skill => skillLabel(skill, isAi)).join(', '))
    setCopiedGroup(group)
    window.setTimeout(() => setCopiedGroup(null), 1500)
  }

  return (
    <section className="skills-panel" aria-labelledby="skills-comparison-title">
      <div className="skills-panel__header">
        <div className="skills-panel__title">
          <span className="skills-panel__icon">
            <ListChecks size={22} />
          </span>
          <div>
            <h2 id="skills-comparison-title">Your skills at a glance</h2>
            {hasMissingSkills && (
              <p>{isAi ? 'All missing skills start checked. Uncheck any you don’t have before generating your resume.'
                : 'See what matches the role and what you may want to add or highlight.'}</p>
            )}
            {result.skills.some(skill => skill.display_phrase) && (
              <p>The skill name is the keyword. Job wording shows the requested proficiency level.</p>
            )}
          </div>
        </div>
      </div>
      <div className="skills-board">
        {hasMissingSkills && (
          <section
            className="skill-group skill-group--missing"
            aria-labelledby="missing-skills-title"
            data-highlight={missingSkillsDisplay === 'highlight'}
          >
            <div className="skill-group__header">
              <div className="skill-group__heading">
                <span className="skill-group__icon"><CircleAlert size={18} /></span>
                <div>
                  <h3 id="missing-skills-title">Skills Not Found in Your Resume</h3>
                  <p>Skills to add or highlight</p>
                </div>
              </div>
              <div className="skill-group__actions">
                <span className="skill-group__count">{missingSkills.length}</span>
                <Tooltip label="Copy skills not found in your resume">
                  <button
                    type="button"
                    className={`icon-action skill-group-copy${copiedGroup === 'missing' ? ' is-copied' : ''}`}
                    aria-label="Copy skills not found in your resume"
                    onClick={() => void copySkills('missing', missingSkills)}
                  >
                    {copiedGroup === 'missing' ? <Check size={16} /> : <Copy size={16} />}
                    {copiedGroup === 'missing' ? 'Copied' : 'Copy all'}
                  </button>
                </Tooltip>
              </div>
            </div>
            <SkillRows skills={missingSkills} available={false} label="Missing skills" onDismiss={confirmMissingSkill} />
          </section>
        )}

        <section className="skill-group skill-group--matched" aria-labelledby="matched-skills-title">
          <div className="skill-group__header">
            <div className="skill-group__heading">
              <span className="skill-group__icon"><Sparkles size={18} /></span>
              <div>
                <h3 id="matched-skills-title">Skills Found in Your Resume</h3>
                <p>Skills found in your resume</p>
              </div>
            </div>
            <div className="skill-group__actions">
              <span className="skill-group__count">{result.total_matching_skills_in_resume}</span>
              <Tooltip label="Copy skills found in your resume">
                <button
                  type="button"
                  className={`icon-action skill-group-copy${copiedGroup === 'found' ? ' is-copied' : ''}`}
                  aria-label="Copy skills found in your resume"
                  onClick={() => void copySkills('found', foundSkills)}
                  disabled={foundSkills.length === 0}
                >
                  {copiedGroup === 'found' ? <Check size={16} /> : <Copy size={16} />}
                  {copiedGroup === 'found' ? 'Copied' : 'Copy all'}
                </button>
              </Tooltip>
            </div>
          </div>
          <SkillRows skills={foundSkills} available label="Found skills" />
        </section>
        <span className="visually-hidden" aria-live="polite">
          {copiedGroup ? 'Skills copied' : ''}
        </span>
      </div>
    </section>
  )
}
