export const android = import.meta.env.MODE === 'android'
export const site = 'https://cohab-wbf5.onrender.com'

export async function pickPhoto() {
  const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
  const photo = await Camera.getPhoto({
    source: CameraSource.Prompt, resultType: CameraResultType.Uri, quality: 82,
    width: 1600, height: 1600, correctOrientation: true, saveToGallery: false,
    promptLabelHeader: 'Add a photo', promptLabelPhoto: 'Choose from gallery',
    promptLabelPicture: 'Take a photo',
  })
  if (!photo.webPath) throw new Error('Photo unavailable')
  const response = await fetch(photo.webPath)
  if (!response.ok) throw new Error('Photo unavailable')
  return new File([await response.blob()], 'photo.jpg', { type: 'image/jpeg' })
}

export function photoError(error: unknown) {
  return /cancel|no image picked|no photos selected/i.test(String(error))
    ? '' : 'Could not open the photo. Try another image or check camera access.'
}

export function feedback() {
  if (android && document.documentElement.dataset.reduce !== 'yes') {
    void import('@capacitor/haptics').then(({Haptics, ImpactStyle}) =>
      Haptics.impact({ style: ImpactStyle.Light })).catch(() => {})
  }
}

export function clearDrafts() {
  if (!android) return
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('cohab.draft.') || key.startsWith('cohab.onboarding.draft.')) localStorage.removeItem(key)
    }
  } catch { /* Storage unavailable */ }
}
