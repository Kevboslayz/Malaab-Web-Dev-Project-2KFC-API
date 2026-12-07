import { Router } from 'express'
import mongoose from 'mongoose'
import { Game } from '../models/Game.js'
import { Signup } from '../models/Signup.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { notFound } from '../utils/AppError.js'
import { statsForGames, statsForGame } from '../utils/rosterStats.js'

const router = Router()

function toCard(game, stats) {
  const obj = typeof game.toObject === 'function' ? game.toObject() : { ...game }
  const confirmed = stats?.confirmed ?? 0
  const waiting = stats?.waiting ?? 0
  return {
    ...obj,
    venue: obj.venueId && typeof obj.venueId === 'object' ? obj.venueId : null,
    organiser: obj.organiserId && typeof obj.organiserId === 'object' ? obj.organiserId : null,
    confirmed,
    waiting,
    spotsLeft: Math.max(0, obj.playersNeeded - confirmed),
  }
}

// GET /api/games — list with the Phase 1 filters: q, sport, level, when.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = { status: 'open' }
    if (req.query.sport) filter.sport = String(req.query.sport)
    if (req.query.level) filter.level = String(req.query.level)
    if (req.query.venueId) filter.venueId = String(req.query.venueId)

    const when = String(req.query.when || '')
    if (when === 'tonight' || when === 'next7' || when === 'weekend') {
      const now = new Date()
      const end = new Date(now)
      end.setDate(end.getDate() + (when === 'tonight' ? 1 : 7))
      end.setHours(23, 59, 59, 999)
      filter.startsAt = { $gte: now, $lte: end }
    }

    let query = Game.find(filter)
      .populate('venueId', 'name area sport')
    // Keven's User model is added later; populate only once it exists.
    if (mongoose.models.User) query = query.populate('organiserId', 'name')
    const games = await query.sort({ startsAt: 1 }).lean()

    // Text filter needs the populated venue, so apply it after the query.
    const q = String(req.query.q || '').trim().toLowerCase()
    const matched = q
      ? games.filter((game) =>
          `${game.venueId?.name || ''} ${game.venueId?.area || ''}`.toLowerCase().includes(q),
        )
      : games

    const stats = await statsForGames(matched.map((game) => game._id))
    res.status(200).json(matched.map((game) => toCard(game, stats.get(game._id))))
  }),
)

// GET /api/games/:id — one game with its roster counts and player lists.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    let query = Game.findById(req.params.id).populate('venueId', 'name area sport')
    if (mongoose.models.User) query = query.populate('organiserId', 'name')
    const game = await query.lean()
    if (!game) throw notFound('Game not found')

    const stats = await statsForGame(game._id)

    let confirmedQuery = Signup.find({ gameId: game._id, status: 'confirmed' }).sort({ signedUpAt: 1, _id: 1 })
    let waitlistQuery = Signup.find({ gameId: game._id, status: 'waitlisted' }).sort({ signedUpAt: 1, _id: 1 })

    if (mongoose.models.User) {
      confirmedQuery = confirmedQuery.populate('playerId', 'name')
      waitlistQuery = waitlistQuery.populate('playerId', 'name')
    }

    const confirmedRoster = await confirmedQuery.lean()
    const rawWaitlist = await waitlistQuery.lean()
    const waitlist = rawWaitlist.map((entry, index) => ({
      ...entry,
      position: index + 1,
    }))

    res.status(200).json({
      ...toCard(game, stats),
      confirmedRoster,
      waitlist,
    })
  }),
)

export default router