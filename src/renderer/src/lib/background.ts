export interface ImageOptions {
  /** Längste Seite in Pixeln nach dem Verkleinern */
  maxSide?: number
  quality?: number
  /** Mittig quadratisch zuschneiden (für Cover) */
  square?: boolean
}

/** Liest ein Bild, verkleinert es und gibt es als JPEG-Data-URL zurück. */
export function fileToDataUrl(file: File, { maxSide = 2200, quality = 0.88, square = false }: ImageOptions = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Keine Bilddatei'))
      return
    }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const side = Math.min(img.width, img.height)
      const sx = square ? (img.width - side) / 2 : 0
      const sy = square ? (img.height - side) / 2 : 0
      const sw = square ? side : img.width
      const sh = square ? side : img.height
      const scale = Math.min(1, maxSide / Math.max(sw, sh))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(sw * scale))
      canvas.height = Math.max(1, Math.round(sh * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(url)
        reject(new Error('Canvas nicht verfügbar'))
        return
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Bild konnte nicht geladen werden'))
    }
    img.src = url
  })
}

/** Hintergrundbild: bis 2200 px, Seitenverhältnis bleibt. */
export const fileToBackground = (file: File): Promise<string> => fileToDataUrl(file)

/** Cover: quadratisch zugeschnitten, 600 px reichen für alle Anzeigen. */
export const fileToCover = (file: File): Promise<string> =>
  fileToDataUrl(file, { maxSide: 600, quality: 0.85, square: true })
