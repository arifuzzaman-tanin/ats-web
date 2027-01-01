import { characterCount } from '../inputLimits'

interface CharacterCounterProps {
  id: string
  value: string
  limit: number
}

export function CharacterCounter({ id, value, limit }: CharacterCounterProps) {
  const count = characterCount(value)
  const status = count > limit ? 'exceeded' : count >= limit * 0.9 ? 'warning' : undefined

  return (
    <small id={id} data-limit={status}>
      {count.toLocaleString('en-US')} / {limit.toLocaleString('en-US')} characters
    </small>
  )
}
