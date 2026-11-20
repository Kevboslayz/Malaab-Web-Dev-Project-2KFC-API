import { AppError } from '../utils/AppError.js'

// Anything that falls through the routes becomes a JSON 404, not Express's
// default HTML page.
export function notFound(req, _res, next) {
  next(new AppError(404, `No route for ${req.method} ${req.originalUrl}`))
}
