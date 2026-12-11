const FILE_SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

export function fileIconName(type: string | null | undefined) {
  const mime = type ?? ''
  if (mime === 'application/pdf') return 'i-lucide-file-text'
  if (mime.startsWith('image/')) return 'i-lucide-file-image'
  if (mime.startsWith('video/')) return 'i-lucide-file-video'
  if (mime.startsWith('audio/')) return 'i-lucide-file-audio'
  if (mime.includes('spreadsheet') || mime.includes('excel') || mime === 'text/csv')
    return 'i-lucide-file-spreadsheet'
  if (mime.includes('word') || mime.includes('document')) return 'i-lucide-file-type'
  if (mime.includes('zip') || mime.includes('compressed')) return 'i-lucide-file-archive'
  return 'i-lucide-file'
}

/** Lowercase extension of a file name without the dot, or `null` when it has none. */
export function fileExtension(name: string) {
  const dot = name.lastIndexOf('.')
  if (dot === -1 || dot === name.length - 1) return null
  return name.slice(dot + 1).toLowerCase()
}

export function fileExtensionLabel(file: { name: string; type?: string | null }) {
  const dot = file.name.lastIndexOf('.')
  if (dot !== -1) return file.name.slice(dot + 1).toUpperCase()
  const subtype = file.type?.split('/')[1]?.split(/[+.;-]/)[0]
  return subtype ? subtype.toUpperCase() : '—'
}

/** Formats bytes with the locale's units: "2 kB" in English, "2 ko" in French. */
export function formatFileSize(bytes: number, locale: string) {
  let size = bytes
  let unit = 0
  while (size >= 1024 && unit < FILE_SIZE_UNITS.length - 1) {
    size /= 1024
    unit += 1
  }
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: unit > 0 && size < 10 ? 1 : 0,
    style: 'unit',
    unit: FILE_SIZE_UNITS[unit],
    unitDisplay: 'short',
  }).format(size)
}

export function fileNameFromUrl(url: string) {
  const parts = (url.split(/[?#]/)[0] ?? '').split('/').filter((part) => part.length > 0)
  const segment = parts.at(-1) ?? url
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function isImageType(type: string | null | undefined) {
  return Boolean(type?.startsWith('image/'))
}

/** Extensions per MIME type, read when the browser gives a file no type (.heic, some .docx) or the wrong one. */
const EXTENSIONS_BY_TYPE: Record<string, readonly string[]> = {
  'application/msword': ['.doc'],
  'application/pdf': ['.pdf'],
  'application/vnd.ms-excel': ['.xls'],
  'application/vnd.oasis.opendocument.text': ['.odt'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/zip': ['.zip'],
  'audio/mpeg': ['.mp3'],
  'image/gif': ['.gif'],
  'image/heic': ['.heic'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/svg+xml': ['.svg'],
  'image/webp': ['.webp'],
  'text/csv': ['.csv'],
  'text/plain': ['.txt'],
  'video/mp4': ['.mp4'],
}
const EXTENSIONS_BY_FAMILY: Record<string, readonly string[]> = {
  'audio/': ['.aac', '.flac', '.m4a', '.mp3', '.ogg', '.wav'],
  'image/': [
    '.avif',
    '.bmp',
    '.gif',
    '.heic',
    '.heif',
    '.jpeg',
    '.jpg',
    '.png',
    '.svg',
    '.tif',
    '.tiff',
    '.webp',
  ],
  'video/': ['.avi', '.m4v', '.mkv', '.mov', '.mp4', '.webm'],
}
const JPEG = ['.jpg', '.jpeg']

function fileMatchesFormat(format: string, name: string, type: string) {
  const hasExtension = (extensions: readonly string[]) =>
    extensions.some((extension) => name.endsWith(extension))
  if (format.endsWith('/*')) {
    const family = format.slice(0, -1)
    return type ? type.startsWith(family) : hasExtension(EXTENSIONS_BY_FAMILY[family] ?? [])
  }
  if (format.includes('/')) {
    if (type === format) return true
    const extensions = EXTENSIONS_BY_TYPE[format]
    // A known extension wins over a mismatched type (Windows reports .csv as application/vnd.ms-excel);
    // a typeless file of a format with no known extension is left to the server.
    return extensions ? hasExtension(extensions) : !type
  }
  const extension = format.startsWith('.') ? format : `.${format}`
  return hasExtension(JPEG.includes(extension) ? JPEG : [extension])
}

/**
 * Whether a file matches an `accept` list (`.pdf`, `application/pdf`, `image/*`), as the browser's
 * picker reads it. Drag and drop skips the picker, so fields check dropped files with this.
 */
export function acceptsFile(accept: string, file: { name: string; type: string }) {
  const formats = accept
    .split(',')
    .map((format) => format.trim().toLowerCase())
    .filter((format) => format && format !== '*/*' && format !== '*')
  if (formats.length === 0) return true

  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return formats.some((format) => fileMatchesFormat(format, name, type))
}
