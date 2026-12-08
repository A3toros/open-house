import PromptPicture from './PromptPicture'

export const activities = [
  {
    slug: 'prompt-picture',
    title: 'Prompt Picture Studio',
    description: 'Type an idea and make a Greeniverse picture. Saved pictures appear in the gallery.',
    component: PromptPicture,
  },
] as const

export type ActivityConfig = (typeof activities)[number]
