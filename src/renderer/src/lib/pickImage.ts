let keep: HTMLInputElement | null = null

/** Öffnet den Dateidialog für ein Bild. Liefert null, wenn abgebrochen wurde. */
export function pickImageFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    keep = input
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}
