const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { query } = require('./db')
const { appError, classifyUnknown } = require('./errors')

const MAX_BYTES = 8 * 1024 * 1024

const getMediaDir = () => {
  const dir = path.resolve(process.env.MEDIA_DIR || path.join(process.cwd(), 'data', 'generated'))
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

const extensionForMime = (mime) => {
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'jpg'
  if (mime === 'image/webp') return 'webp'
  return 'png'
}

const parseDataUrl = (value) => {
  const match = String(value).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
  if (!match) return null
  return {
    mime: match[1],
    buffer: Buffer.from(match[2], 'base64'),
  }
}

const downloadImage = async (url) => {
  const response = await fetch(url)
  if (!response.ok) {
    throw appError('OPENAI_UNAVAILABLE')
  }
  const mime = response.headers.get('content-type') || 'image/png'
  const buffer = Buffer.from(await response.arrayBuffer())
  return { mime: mime.split(';')[0], buffer }
}

const resolveImageBuffer = async (imageValue) => {
  if (!imageValue || typeof imageValue !== 'string') {
    throw appError('OPENAI_EMPTY_RESULT')
  }

  if (imageValue.startsWith('data:image')) {
    const parsed = parseDataUrl(imageValue)
    if (!parsed) throw appError('OPENAI_EMPTY_RESULT')
    return parsed
  }

  if (imageValue.startsWith('http://') || imageValue.startsWith('https://')) {
    return downloadImage(imageValue)
  }

  if (imageValue.startsWith('/media/generated/')) {
    const fileName = path.basename(imageValue)
    const filePath = path.join(getMediaDir(), fileName)
    const buffer = fs.readFileSync(filePath)
    const ext = path.extname(fileName).slice(1) || 'png'
    return { mime: ext === 'jpg' ? 'image/jpeg' : `image/${ext}`, buffer }
  }

  throw appError('IMAGE_SAVE_FAILED')
}

const saveGeneratedImage = async ({
  imageValue,
  activitySlug,
  prompt = null,
  style = null,
  sessionId = null,
}) => {
  try {
    const { mime, buffer } = await resolveImageBuffer(imageValue)
    if (buffer.length > MAX_BYTES) {
      throw appError('IMAGE_TOO_LARGE')
    }

    const id = crypto.randomUUID()
    const fileName = `${id}.${extensionForMime(mime)}`
    const filePath = path.join(getMediaDir(), fileName)
    fs.writeFileSync(filePath, buffer)

    const publicUrl = `/media/generated/${fileName}`
    await query(
      `INSERT INTO generated_images (id, session_id, activity_slug, prompt, style, file_name, public_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, sessionId, activitySlug, prompt, style, fileName, publicUrl],
    )

    return { id, publicUrl, fileName }
  } catch (error) {
    if (error?.appCode) throw error
    const classified = classifyUnknown(error)
    throw appError(classified === 'SERVER_ERROR' ? 'IMAGE_SAVE_FAILED' : classified)
  }
}

const listGeneratedImages = async ({ limit = 48, offset = 0 } = {}) => {
  const wantsAll = String(limit).toLowerCase() === 'all'
  const safeLimit = wantsAll ? null : Math.min(Math.max(Number(limit) || 48, 1), 100)
  const safeOffset = Math.max(Number(offset) || 0, 0)
  const countResult = await query('SELECT COUNT(*)::int AS total FROM generated_images')
  const result = wantsAll
    ? await query(
        `SELECT id, activity_slug, prompt, style, public_url, created_at
         FROM generated_images
         ORDER BY created_at DESC
         OFFSET $1`,
        [safeOffset],
      )
    : await query(
        `SELECT id, activity_slug, prompt, style, public_url, created_at
         FROM generated_images
         ORDER BY created_at DESC
         LIMIT $1 OFFSET $2`,
        [safeLimit, safeOffset],
      )
  return { images: result.rows, total: countResult.rows[0]?.total || 0 }
}

const deleteGeneratedImage = async (id) => {
  const pictureId = String(id || '').trim()
  if (!pictureId) throw appError('PICTURE_ID_MISSING')

  try {
    const found = await query('SELECT id, file_name FROM generated_images WHERE id = $1', [pictureId])
    if (!found.rowCount) throw appError('PICTURE_NOT_FOUND')

    const fileName = path.basename(found.rows[0].file_name)
    const filePath = path.join(getMediaDir(), fileName)
    await query('DELETE FROM generated_images WHERE id = $1', [pictureId])
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    return { id: pictureId }
  } catch (error) {
    if (error?.appCode) throw error
    const classified = classifyUnknown(error)
    throw appError(classified === 'SERVER_ERROR' ? 'PICTURE_DELETE_FAILED' : classified)
  }
}

module.exports = {
  getMediaDir,
  resolveImageBuffer,
  saveGeneratedImage,
  listGeneratedImages,
  deleteGeneratedImage,
}
