import { connectDB, disconnectDB } from '../config/db.js'
import { Venue } from '../models/Venue.js'
import { Game } from '../models/Game.js'
import { seedVenues } from '../data/venues.js'
import { seedGames } from '../data/games.js'
import bcrypt from 'bcrypt'
import { User } from '../models/User.js'
import { seedUsers } from '../data/users.js'
import { Signup } from '../models/Signup.js'
import { seedSignups } from '../data/signups.js'

// Kevin owns the Venue + Game seeders. Keven adds users, Francois adds
// signups; add their seed calls here when their models land.
async function seed() {
  await connectDB()

  const venues = await Venue.bulkWrite(
    seedVenues.map((venue) => ({
      updateOne: { filter: { _id: venue._id }, update: { $set: venue }, upsert: true },
    })),
  )
  const games = await Game.bulkWrite(
    seedGames.map((game) => ({
      updateOne: { filter: { _id: game._id }, update: { $set: game }, upsert: true },
    })),
  )

  // Users (Keven): every seeded account gets the same demo password, hashed
  // with bcrypt — the database never sees it in plain text.
  const passwordHash = await bcrypt.hash(process.env.SEED_PASSWORD || 'malaab2026', 12)
  const users = await User.bulkWrite(
    seedUsers.map((user) => ({
      updateOne: {
        filter: { _id: user._id },
        update: { $set: { ...user, passwordHash } },
        upsert: true,
      },
    })),
  )

  const signups = await Signup.bulkWrite(
    seedSignups.map((signup) => ({
      updateOne: { filter: { _id: signup._id }, update: { $set: signup }, upsert: true },
    })),
  )

  console.log(
    `[malaab] seed complete: ${venues.upsertedCount + venues.modifiedCount} venues, ` +
      `${games.upsertedCount + games.modifiedCount} games, ` +
      `${users.upsertedCount + users.modifiedCount} users, ` +
      `${signups.upsertedCount + signups.modifiedCount} signups`,
  )
  await disconnectDB()
}

seed().catch(async (error) => {
  console.error('[malaab] seed failed:', error.message)
  await disconnectDB().catch(() => {})
  process.exit(1)
})
