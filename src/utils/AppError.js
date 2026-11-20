// Every deliberate failure in the API throws one of these. The single error
// handler turns it into a JSON response; nothing leaky reaches the client.
export class AppError extends Error {
  constructor(status, message, details) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.details = details
    this.isOperational = true
    Error.captureStackTrace?.(this, AppError)
  }
}

export const badRequest = (message, details) => new AppError(400, message, details)
export const unauthorized = (message = 'Sign in to continue') => new AppError(401, message)
export const forbidden = (message = 'You are not allowed to do that') => new AppError(403, message)
export const notFound = (message = 'Not found') => new AppError(404, message)
export const conflict = (message, details) => new AppError(409, message, details)
