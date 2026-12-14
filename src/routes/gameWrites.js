import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import mongoose from 'mongoose'
import { requireAuth } from '../middleware/auth.js'
import { requireGameOwner } from '../middleware/requireGameOwner.js'
import { Game } from '../models/Game.js'
import { Signup } from '../models/Signup.js'
import { Venue } from '../models/Venue.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { badRequest, conflict, notFound } from '../utils/AppError.js'
import { statsForGame } from '../utils/rosterStats.js'

const router = Router()
const levels = new Set(['Casual', 'Competitive'])

function requestBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Send a JSON object')
  }
  return body
}

function parseGameFields(body, { partial = false } = {}) {
  requestBody(body)
  const fields = {}

  if (!partial || Object.hasOwn(body, 'venueId')) {
    if (typeof body.venueId !== 'string' || !body.venueId.trim()) {
      throw badRequest('Choose a venue', { venueId: 'Choose a venue.' })
    }
    fields.venueId = body.venueId.trim()
  }

  if (!partial || Object.hasOwn(body, 'level')) {
    if (!levels.has(body.level)) {
      throw badRequest('Choose a valid game level', { level: 'Choose Casual or Competitive.' })
    }
    fields.level = body.level
  }

  if (!partial || Object.hasOwn(body, 'startsAt')) {
    const startsAt = new Date(body.startsAt)
    if (!body.startsAt || !Number.isFinite(startsAt.getTime())) {
      throw badRequest('Choose a valid start time', { startsAt: 'Enter a valid date and time.' })
    }
    if (startsAt.getTime() <= Date.now()) {
      throw badRequest('The game must start in the future', {
        startsAt: 'Choose a future date and time.',
      })
    }
    fields.startsAt = startsAt
  }

  if (Object.hasOwn(body, 'durationMinutes') || (!partial && body.durationMinutes === undefined)) {
    const duration =
      body.durationMinutes === undefined && !partial ? 90 : Number(body.durationMinutes)
    if (!Number.isInteger(duration) || duration < 1) {
      throw badRequest('Enter a valid game duration', {
        durationMinutes: 'Enter a positive number of minutes.',
      })
    }
    fields.durationMinutes = duration
  }

  if (!partial || Object.hasOwn(body, 'playersNeeded')) {
    const players = Number(body.playersNeeded)
    if (!Number.isInteger(players) || players < 1) {
      throw badRequest('Enter a valid player count', {
        playersNeeded: 'Enter at least one player.',
      })
    }
    fields.playersNeeded = players
  }

  if (!partial || Object.hasOwn(body, 'costPerPlayer')) {
    const cost = Number(body.costPerPlayer)
    if (
      body.costPerPlayer === null ||
      body.costPerPlayer === '' ||
      !Number.isFinite(cost) ||
      cost < 0
    ) {
      throw badRequest('Enter a valid cost', { costPerPlayer: 'Enter a cost of zero or more.' })
    }
    fields.costPerPlayer = cost
  }

  if (Object.hasOwn(body, 'notes') || !partial) {
    if (body.notes !== undefined && typeof body.notes !== 'string') {
      throw badRequest('Notes must be text', { notes: 'Enter text for notes.' })
    }
    fields.notes = (body.notes ?? '').trim()
  }

  return fields
}

async function venueFor(venueId) {
  const venue = await Venue.findById(venueId)
  if (!venue) throw notFound('Venue not found')
  return venue
}

async function assertCapacity(venue, playersNeeded) {
  if (playersNeeded > venue.maxPlayers) {
    throw badRequest(`${venue.name} holds up to ${venue.maxPlayers} players`, {
      playersNeeded: `This venue holds up to ${venue.maxPlayers} players.`,
    })
  }
}

async function assertConfirmedPlayersFit(game, playersNeeded) {
  const collection = mongoose.connection.db?.collection('signups')
  if (!collection) return

  const confirmed = await collection.countDocuments({
    gameId: game._id,
    status: 'confirmed',
  })
  if (playersNeeded < confirmed) {
    throw conflict('The player limit cannot be lower than the confirmed roster', {
      playersNeeded: `${confirmed} players are already confirmed.`,
    })
  }
}

async function gameResponse(game, venue, organiser) {
  const stats = await statsForGame(game._id)
  const fields = typeof game.toObject === 'function' ? game.toObject() : { ...game }
  return {
    ...fields,
    venue: {
      _id: venue._id,
      name: venue.name,
      area: venue.area,
      sport: venue.sport,
    },
    organiser: organiser ? { _id: organiser._id, name: organiser.name } : null,
    confirmed: stats.confirmed,
    waiting: stats.waiting,
    spotsLeft: Math.max(0, fields.playersNeeded - stats.confirmed),
  }
}

// The organiser always comes from the verified token, never the request body.
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const fields = parseGameFields(req.body)
    const venue = await venueFor(fields.venueId)
    await assertCapacity(venue, fields.playersNeeded)

    const game = await Game.create({
      ...fields,
      _id: `g${randomUUID()}`,
      organiserId: req.user._id,
      sport: venue.sport,
      status: 'open',
    })
    await Signup.create({
      _id: `s_${randomUUID()}`,
      gameId: game._id,
      playerId: req.user._id,
      status: 'confirmed',
    })

    res.status(201).json(await gameResponse(game, venue, req.user))
  }),
)

router.patch(
  '/:id',
  requireAuth,
  requireGameOwner,
  asyncHandler(async (req, res) => {
    if (req.game.status !== 'open') {
      throw conflict('Only upcoming open games can be edited')
    }

    const fields = parseGameFields(req.body, { partial: true })
    if (Object.keys(fields).length === 0) {
      throw badRequest('Provide at least one game field to update')
    }

    const venue = await venueFor(fields.venueId ?? req.game.venueId)
    const playersNeeded = fields.playersNeeded ?? req.game.playersNeeded
    await assertCapacity(venue, playersNeeded)
    await assertConfirmedPlayersFit(req.game, playersNeeded)

    Object.assign(req.game, fields, { sport: venue.sport })
    await req.game.save()

    res.status(200).json(await gameResponse(req.game, venue, req.user))
  }),
)

// DELETE is the app's cancel action: retain the record for roster/history links.
router.delete(
  '/:id',
  requireAuth,
  requireGameOwner,
  asyncHandler(async (req, res) => {
    if (req.game.status === 'played') {
      throw conflict('A played game cannot be cancelled')
    }
    if (req.game.status !== 'cancelled') {
      req.game.status = 'cancelled'
      await req.game.save()
    }
    res.status(204).end()
  }),
)

export default router
