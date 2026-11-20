import mongoose from 'mongoose'

// Read-only counts for the games list. The signups collection and all writes
// to it belong to Francois; this only aggregates what is already there, so
// spots-left is still computed and never stored on a game.
export async function statsForGames(gameIds = []) {
  if (gameIds.length === 0) return new Map()
  const collection = mongoose.connection.db?.collection('signups')
  if (!collection) return new Map()

  const rows = await collection
    .aggregate([
      { $match: { gameId: { $in: gameIds }, status: { $in: ['confirmed', 'waitlisted'] } } },
      {
        $group: {
          _id: { gameId: '$gameId', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray()

  const stats = new Map()
  for (const row of rows) {
    const entry = stats.get(row._id.gameId) || { confirmed: 0, waiting: 0 }
    if (row._id.status === 'confirmed') entry.confirmed = row.count
    else entry.waiting = row.count
    stats.set(row._id.gameId, entry)
  }
  return stats
}

export async function statsForGame(gameId) {
  const stats = await statsForGames([gameId])
  return stats.get(gameId) || { confirmed: 0, waiting: 0 }
}
