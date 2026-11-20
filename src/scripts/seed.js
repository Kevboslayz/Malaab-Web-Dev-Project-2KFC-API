import { connectDB, disconnectDB } from '../config/db.js'
import { Venue } from '../models/Venue.js'
import { Game } from '../models/Game.js'
import { seedVenues } from '../data/venues.js'
import { seedGames } from '../data/games.js'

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

  console.log(
    `[malaab] seed complete: ${venues.upsertedCount + venues.modifiedCount} venues, ` +
      `${games.upsertedCount + games.modifiedCount} games`,
  )
  await disconnectDB()
}

seed().catch(async (error) => {
  console.error('[malaab] seed failed:', error.message)
  await disconnectDB().catch(() => {})
  process.exit(1)
})
