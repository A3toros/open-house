import { useEffect, useState } from 'react'
import { apiClient } from '../../services/apiClient'
import { ErrorBanner } from '../ui/ErrorBanner'
import { appErrorFromCode, toAppError, type AppError } from '../../services/appError'
import { PictureLightbox } from './PictureLightbox'

export type GalleryImage = {
  id: string
  activity_slug: string
  prompt: string | null
  style: string | null
  public_url: string
  created_at: string
}

type GeneratedPictureWallProps = {
  limit?: number | 'all'
  title?: string
  emptyText?: string
  refreshKey?: string
}

export const GeneratedPictureWall = ({
  limit = 12,
  title = 'Generated pictures',
  emptyText = 'No pictures yet. Make one in Prompt Picture Studio.',
  refreshKey,
}: GeneratedPictureWallProps) => {
  const [images, setImages] = useState<GalleryImage[]>([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<AppError>()
  const [imageError, setImageError] = useState<AppError>()
  const [selected, setSelected] = useState<GalleryImage | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<AppError>()
  const [reloadKey, setReloadKey] = useState(0)

  const closeSelected = () => {
    setSelected(null)
    setConfirmDelete(false)
    setDeleteError(undefined)
  }

  const handleDelete = async () => {
    if (!selected) return
    setDeleting(true)
    setDeleteError(undefined)
    try {
      await apiClient.delete(`/gallery?id=${encodeURIComponent(selected.id)}`)
      closeSelected()
      setReloadKey((value) => value + 1)
    } catch (err) {
      setDeleteError(toAppError(err))
    } finally {
      setDeleting(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const data = await apiClient.get<{ images: GalleryImage[]; total?: number }>(`/gallery?limit=${limit}`)
        if (!cancelled) {
          setImages(data.images)
          setTotal(data.total ?? data.images.length)
          setError(undefined)
        }
      } catch (err) {
        if (!cancelled) setError(toAppError(err))
      }
    }
    load()
    const timer = window.setInterval(load, 5000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [limit, refreshKey, reloadKey])

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-display text-2xl text-[#1B3324]">{title}</h2>
        <p className="text-sm text-[#3F5A48]">
          {limit === 3 && total > images.length ? `Last ${images.length} of ${total}` : `${total} saved`}
        </p>
      </div>

      {error && <ErrorBanner error={error} onRetry={() => setReloadKey((value) => value + 1)} />}
      {imageError && <ErrorBanner error={imageError} />}

      {images.length === 0 && !error && (
        <p className="rounded-2xl border border-[#1B3324]/12 bg-[#E8F3E4] p-6 text-[#3F5A48]">{emptyText}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image) => (
          <button
            key={image.id}
            type="button"
            onClick={() => {
              setSelected(image)
              setConfirmDelete(false)
              setDeleteError(undefined)
            }}
            className="overflow-hidden rounded-2xl border border-[#1F7A38]/20 bg-[#E8F3E4] text-left hover:border-[#1F7A38]/50"
          >
            <img
              src={image.public_url}
              alt={image.prompt || 'Saved picture'}
              className="h-48 w-full object-cover"
              onError={() => setImageError(appErrorFromCode('IMAGE_LOAD_FAILED'))}
            />
            <p className="line-clamp-2 p-3 text-sm text-[#3F5A48]">{image.prompt || 'Saved picture'}</p>
          </button>
        ))}
      </div>

      {selected && (
        <PictureLightbox
          src={selected.public_url}
          alt={selected.prompt || 'Saved picture'}
          caption={selected.prompt}
          downloadName={`greeniverse-${selected.id}.png`}
          onClose={closeSelected}
          onImageError={() => setImageError(appErrorFromCode('IMAGE_LOAD_FAILED'))}
          notice={
            <>
              {deleteError && <ErrorBanner error={deleteError} onRetry={() => void handleDelete()} />}
              {confirmDelete && <p className="text-sm text-white">Delete this picture from the gallery?</p>}
            </>
          }
          actions={
            confirmDelete ? (
              <>
                <button
                  type="button"
                  disabled={deleting}
                  className="min-h-11 rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:bg-rose-700/50"
                  onClick={() => void handleDelete()}
                >
                  {deleting ? 'Deleting…' : 'Delete picture'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  className="min-h-11 rounded-xl border border-white/40 px-4 py-2 text-sm text-white"
                  onClick={() => setConfirmDelete(false)}
                >
                  Keep picture
                </button>
              </>
            ) : (
              <button
                type="button"
                className="min-h-11 rounded-xl border border-rose-300/70 px-4 py-2 text-sm text-rose-100 hover:bg-rose-500/20"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </button>
            )
          }
        />
      )}
    </section>
  )
}
