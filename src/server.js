import { createApp } from './app.js'
import { config } from './config/env.js'
import { connectDB } from './config/db.js'

const app = createApp()

connectDB()
  .then(() => {
    app.listen(config.port, () => {
      console.log(`[malaab] API listening on port ${config.port}`)
    })
  })
  .catch((error) => {
    console.error('[malaab] could not start:', error.message)
    process.exit(1)
  })
