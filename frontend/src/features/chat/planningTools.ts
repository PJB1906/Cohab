import { attributeLabel } from '@/data/attributes'
import { INTEREST_TAGS } from '@/data/questionnaire'

type Side = { slots?: string[]; team?: boolean; [key: string]: boolean | number | string[] | undefined }
export type Plan = {
  mine: Side
  theirs: Side
  eligible: boolean
  slots: string[]
  agreed: string[]
  terms: Record<string, string[]>
  fit: number
  habits: string[]
  interests: string[]
}

export function cardHeading(p: Plan) {
  return 'Our Cohab match · ' + p.fit + '%\n' + p.habits.map(attributeLabel).join(' · ') + '\n'
}

export function icebreakers(plan?: Plan) {
  const tag = INTEREST_TAGS.find((t) => plan?.interests.includes(t.value))?.label
  const habit = plan?.habits[0]
  return [
    tag ? 'We both like ' + tag.toLowerCase() + '. What got you into it?' : 'When are you planning to move in?',
    habit
      ? 'We seem to agree on ' +
        attributeLabel(habit).toLowerCase() +
        '. How does that work in your current place?'
      : 'What’s a typical weekday like for you?',
  ]
}
