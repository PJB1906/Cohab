import { registerPlugin } from '@capacitor/core'

export const device = registerPlugin<{
  tapFeedback(options?: {enabled: boolean}): Promise<{enabled: boolean}>
  clearSession(): Promise<void>
  lockStatus(): Promise<{enabled:boolean}>
  toggleLock(): Promise<{enabled:boolean}>
  openDownload(): Promise<void>
}>('CohabDevice')
