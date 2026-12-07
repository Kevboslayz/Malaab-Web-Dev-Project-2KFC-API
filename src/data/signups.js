// Migrated from Phase 1 src/data/mockData.ts. Signups are listed in arrival
// order; the first `playersNeeded` are confirmed and the rest waitlisted.
import { seedGames } from './games.js'

const lists = {
  g1: ['u2', 'u4', 'u5', 'u6', 'u7', 'u8', 'u9', 'u10', 'u1', 'u16', 'u11', 'u17'],
  g2: ['u3', 'u2', 'u4', 'u5', 'u6', 'u7', 'u8', 'u9', 'u10', 'u18', 'u11', 'u12', 'u1', 'u14'],
  g3: ['u1', 'u15', 'u13', 'u16'],
  g4: ['u4', 'u1', 'u6', 'u8', 'u11', 'u12', 'u14', 'u18', 'u3'],
  g5: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'],
  g6: ['u1', 'u12', 'u14', 'u15'],
  g7: ['u15', 'u13', 'u18'],
}

const HOUR = 60 * 60 * 1000

export const seedSignups = seedGames.flatMap((game) => {
  const players = lists[game._id] || []
  return players.map((playerId, index) => ({
    _id: `${game._id}-s${index + 1}`,
    gameId: game._id,
    playerId,
    status: index < game.playersNeeded ? 'confirmed' : 'waitlisted',
    signedUpAt: new Date(game.startsAt.getTime() - (players.length - index) * 3 * HOUR),
  }))
})
