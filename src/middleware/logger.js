import morgan from 'morgan'
import { config } from '../config/env.js'

// Request logging is one of the three required Express pieces (alongside
// JSON parsing and the single error handler). Skip noisy access logs in tests.
const format = ':method :url :status :res[content-length]b - :response-time ms'

const logger =
  config.nodeEnv === 'test'
    ? (_req, _res, next) => next()
    : morgan(format, {
        skip: (req) => req.path === '/api/health',
      })

export default logger
