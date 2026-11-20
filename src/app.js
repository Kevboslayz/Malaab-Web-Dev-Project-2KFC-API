import express from 'express'
import cors from 'cors'
import { config } from './config/env.js'
import { AppError } from './utils/AppError.js'
import logger from './middleware/logger.js'
import routes from './routes/index.js'
import { notFound } from './middleware/notFound.js'
import { errorHandler } from './middleware/errorHandler.js'

// Express middleware order matters: CORS and JSON parsing first, then logging,
// then routes, then the JSON 404, then the single error handler last.
export function createApp() {
  const app = express()
  app.disable('x-powered-by')

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true) // curl / server-to-server
        if (config.clientOrigins.includes(origin)) return callback(null, true)
        return callback(new AppError(403, 'Origin not allowed by CORS'))
      },
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['Content-Type'],
    }),
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(logger)

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'malaab-api',
      uptimeSeconds: Math.round(process.uptime()),
      time: new Date().toISOString(),
    })
  })

  app.use('/api', routes)
  app.use(notFound)
  app.use(errorHandler)

  return app
}
