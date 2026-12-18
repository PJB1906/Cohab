export const project = 'Cohab is an independent, student-developed roommate matching platform created as part of an M.Sc. Data Science academic project at CHRIST University under faculty supervision.'
export const email = 'puranjyotibera@gmail.com'
export const mail = (topic: string) => 'mailto:' + email + '?subject=' + encodeURIComponent('Cohab - ' + topic)
export const version = 'v1.0'
export const effectiveDate: string | null = '19 December 2026'

export const pages = [
  ['privacy', 'Privacy Policy', 'What we need to find you a roommate, who sees it and how to change your mind.'],
  ['terms', 'Terms of Service', 'The rules for joining Cohab, sharing a room and looking out for each other.'],
  ['contact', 'Contact and Support', 'Choose a topic to email the Cohab Project Team. You can also copy the address below.'],
  ['delete-account', 'Delete account', 'How to close your Cohab account, remove your profile and request deletion of your information.'],
  ['about', 'About Cohab', 'A shortlist is a starting point for a conversation. Here’s how we put yours together.'],
  ['community-guidelines', 'Community Guidelines', 'Make it safe to say yes, no or “I need more time”. These rules apply to profiles, rooms and conversations.'],
  ['safety', 'Safety Guidelines', 'From your first message to handing over a deposit, take time to check the details.'],
] as const
export type Page = (typeof pages)[number][0]
