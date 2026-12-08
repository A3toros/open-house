const { ok } = require('./response')
const { fail, failFromError } = require('./errors')
const { listGeneratedImages, deleteGeneratedImage } = require('./imageStore')

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return ok()

  try {
    if (event.httpMethod === 'GET') {
      const params = event.queryStringParameters || {}
      const { images, total } = await listGeneratedImages({
        limit: params.limit,
        offset: params.offset,
      })
      return ok({ images, total })
    }

    if (event.httpMethod === 'DELETE') {
      const params = event.queryStringParameters || {}
      const deleted = await deleteGeneratedImage(params.id)
      return ok({ deleted: true, id: deleted.id })
    }

    return fail('METHOD_NOT_ALLOWED')
  } catch (error) {
    console.error('gallery error', error)
    return failFromError(error, event.httpMethod === 'DELETE' ? 'PICTURE_DELETE_FAILED' : 'GALLERY_LOAD_FAILED')
  }
}
