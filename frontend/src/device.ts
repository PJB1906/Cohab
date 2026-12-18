import { registerPlugin } from '@capacitor/core'

export const device = registerPlugin<{
  clearSession(): Promise<void>
  lockStatus(): Promise<{enabled:boolean}>
  toggleLock(): Promise<{enabled:boolean}>
  openDownload(): Promise<void>
}>('CohabDevice')
