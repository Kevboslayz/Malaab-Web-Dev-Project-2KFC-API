import mongoose from 'mongoose'
import { config } from '../config/env.js'
import { AppError } from '../utils/AppError.js'

// The ONLY error handler in the stack. Every route, middleware and model
// failure ends here and leaves as JSON with a sensible status and message.
// No stack traces, no HTML, ever.
function normalise(err) {
  if (err instanceof AppError) return err

  if (err instanceof mongoose.Error.ValidationError) {
    return new AppError(
      400,
      'Validation failed',
      Object.values(err.errors).map((e) => e.message),
    )
  }
  if (err instanceof mongoose.Error.CastError) {
    return new AppError(400, `Invalid value for ${err.path}`)
  }
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field'
    return new AppError(409, `That ${field} is already in use`)
  }
  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return new AppError(401, 'Your sign-in has expired. Please sign in again.')
  }
  if (err?.type === 'entity.parse.failed') {
    return new AppError(400, 'Request body is not valid JSON')
  }
  if (Number.isInteger(err?.status) || Number.isInteger(err?.statusCode)) {
    return new AppError(err.status ?? err.statusCode, err.message)
  }
  return null
}

export function errorHandler(err, _req, res, _next) {
  const failure = normalise(err) || new AppError(500, 'Something went wrong on our side')

  if (failure.status >= 500) {
    console.error('[malaab] unexpected error:', err)
  }
  if (config.nodeEnv === 'development' && !normalise(err)) {
    console.error(err)
  }

  if (res.headersSent) return

  const body = { status: failure.status, message: failure.message }
  if (failure.details !== undefined) body.details = failure.details
  res.status(failure.status).json(body)
}
