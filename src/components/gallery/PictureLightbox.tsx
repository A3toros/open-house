import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'

type PictureLightboxProps = {
  src: string
  alt: string
  caption?: string | null
  downloadName: string
  onClose: () => void
  onImageError?: () => void
  actions?: ReactNode
  notice?: ReactNode
}

export const PictureLightbox = ({
  src,
  alt,
  caption,
  downloadName,
  onClose,
  onImageError,
  actions,
  notice,
}: PictureLightboxProps) => {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = [
        ...dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]'),
      ]
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus.current?.focus()
    }
  }, [onClose])

  const closeIfOutsidePicture = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose()
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-50 bg-black"
      onClick={onClose}
    >
      <div
        className="absolute inset-0 flex items-center justify-center p-3"
        onClick={closeIfOutsidePicture}
      >
        <img
          src={src}
          alt={alt}
          className="max-h-full max-w-full object-contain"
          onClick={(event) => event.stopPropagation()}
          onError={onImageError}
        />
      </div>
      <div
        className="absolute inset-x-0 bottom-0 space-y-3 bg-black/80 px-4 py-3"
        onClick={(event) => event.stopPropagation()}
      >
        {notice}
        {caption ? (
          <div
            tabIndex={0}
            className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-sm text-white/90"
          >
            {caption}
          </div>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <a
            href={src}
            download={downloadName}
            className="inline-flex min-h-11 items-center rounded-xl border border-white/30 px-4 py-2 text-sm text-white hover:border-white/60"
          >
            Download picture
          </a>
          {actions}
          <button
            ref={closeRef}
            type="button"
            className="min-h-11 rounded-xl border border-white/40 px-4 py-2 text-sm text-white"
            onClick={onClose}
          >
            Close picture
          </button>
        </div>
      </div>
    </div>
  )
}
