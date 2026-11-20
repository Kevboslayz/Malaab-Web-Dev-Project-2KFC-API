// Migrated from Phase 1 src/data/mockData.ts. Dates stay relative to "today"
// so Tonight/Tomorrow remain true after every reseed.
function at(dayOffset, hours, minutes = 0) {
  const d = new Date()
  d.setDate(d.getDate() + dayOffset)
  d.setHours(hours, minutes, 0, 0)
  return d
}

export const seedGames = [
  { _id: 'g1', venueId: 'v2', organiserId: 'u2', sport: 'Basketball', level: 'Competitive', startsAt: at(0, 20, 30), durationMinutes: 90, playersNeeded: 10, costPerPlayer: 6, notes: 'Full court. Bring a light and a dark shirt.', status: 'open' },
  { _id: 'g2', venueId: 'v3', organiserId: 'u3', sport: 'Football', level: 'Casual', startsAt: at(1, 18), durationMinutes: 60, playersNeeded: 10, costPerPlayer: 12, notes: 'Five-a-side. Parking behind the pitch.', status: 'open' },
  { _id: 'g3', venueId: 'v4', organiserId: 'u1', sport: 'Padel', level: 'Casual', startsAt: at(-4, 21), durationMinutes: 90, playersNeeded: 4, costPerPlayer: 15, notes: 'Rackets available at the desk.', status: 'played' },
  { _id: 'g4', venueId: 'v5', organiserId: 'u4', sport: 'Football', level: 'Competitive', startsAt: at(3, 22), durationMinutes: 90, playersNeeded: 10, costPerPlayer: 7, notes: 'Late kick-off, pitch is free from 22:00.', status: 'cancelled' },
  { _id: 'g5', venueId: 'v1', organiserId: 'u1', sport: 'Football', level: 'Casual', startsAt: at(0, 19), durationMinutes: 90, playersNeeded: 10, costPerPlayer: 8, notes: 'Dark shirts. I bring the ball.', status: 'open' },
  { _id: 'g6', venueId: 'v1', organiserId: 'u1', sport: 'Football', level: 'Casual', startsAt: at(2, 10), durationMinutes: 90, playersNeeded: 10, costPerPlayer: 8, notes: 'Morning game, all levels welcome.', status: 'open' },
  { _id: 'g7', venueId: 'v4', organiserId: 'u15', sport: 'Padel', level: 'Casual', startsAt: at(1, 21), durationMinutes: 90, playersNeeded: 4, costPerPlayer: 15, notes: 'Doubles, we rotate partners.', status: 'open' },
]
