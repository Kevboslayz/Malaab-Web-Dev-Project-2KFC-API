// Express 4 does not forward rejected promises to error middleware by itself.
// Wrapping async handlers keeps every route on the same error path.
export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}
