import mongoose from 'mongoose'
import { config } from './env.js'

// One connection for the whole process. Keeping this separate from app.js
// means route tests can create the Express app without a database.
export async function connectDB() {
  if (!config.mongoUri) {
    throw new Error('MONGODB_URI is not configured')
  }
  mongoose.set('strictQuery', true)
  await mongoose.connect(config.mongoUri)
  console.log('[malaab] MongoDB connected')
  return mongoose.connection
}

export async function disconnectDB() {
  await mongoose.disconnect()
}
