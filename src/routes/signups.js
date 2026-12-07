import { Router } from 'express'
import crypto from 'crypto'
import { Game } from '../models/Game.js'
import { Signup } from '../models/Signup.js'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { badRequest, forbidden, notFound, conflict } from '../utils/AppError.js'

const router = Router()

// Helper: attaches derived 1-based arrival-order position to waitlisted signups.
async function getOrderedWaitlist(gameId) {
  const waitlisted = await Signup.find({
    gameId,
    status: 'waitlisted',
  })
    .sort({ signedUpAt: 1, _id: 1 })
    .lean()

  return waitlisted.map((entry, index) => ({
    ...entry,
    position: index + 1,
  }))
}

// Helper: cancels an active signup and promotes the earliest waitlisted
// player (by signedUpAt) to confirmed if a confirmed spot opened up.
async function cancelAndPromote(gameId, targetSignup) {
  const wasConfirmed = targetSignup.status === 'confirmed'

  targetSignup.status = 'cancelled'
  await targetSignup.save()

  if (wasConfirmed) {
    const nextInLine = await Signup.findOne({
      gameId,
      status: 'waitlisted',
    }).sort({ signedUpAt: 1, _id: 1 })

    if (nextInLine) {
      nextInLine.status = 'confirmed'
      await nextInLine.save()
      return nextInLine
    }
  }

  return null
}

// POST /api/signups/games/:id — Join a game (confirmed or waitlisted)
router.post(
  '/games/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const playerId = String(req.user._id)
    const gameId = String(req.params.id)

    const game = await Game.findById(gameId)
    if (!game) {
      throw notFound('Game not found')
    }

    if (game.status !== 'open') {
      throw badRequest('This game is no longer open for signups')
    }

    // Prevent duplicate active signups for the same game
    const existing = await Signup.findOne({
      gameId,
      playerId,
      status: { $in: ['confirmed', 'waitlisted'] },
    })
    if (existing) {
      throw conflict('You are already signed up for this game')
    }

    const confirmedCount = await Signup.countDocuments({
      gameId,
      status: 'confirmed',
    })

    const status = confirmedCount >= game.playersNeeded ? 'waitlisted' : 'confirmed'

    const signup = await Signup.create({
      _id: `s_${crypto.randomUUID().slice(0, 8)}`,
      gameId,
      playerId,
      status,
      signedUpAt: new Date(),
    })

    const responseBody = signup.toObject()
    if (status === 'waitlisted') {
      const waitlist = await getOrderedWaitlist(gameId)
      const entry = waitlist.find((item) => item._id === signup._id)
      responseBody.position = entry ? entry.position : waitlist.length
    } else {
      responseBody.position = null
    }

    res.status(201).json(responseBody)
  }),
)

// DELETE /api/signups/games/:id/me — Current player drops out
router.delete(
  '/games/:id/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const playerId = String(req.user._id)
    const gameId = String(req.params.id)

    const game = await Game.findById(gameId)
    if (!game) {
      throw notFound('Game not found')
    }

    const signup = await Signup.findOne({
      gameId,
      playerId,
      status: { $in: ['confirmed', 'waitlisted'] },
    })
    if (!signup) {
      throw notFound('You are not signed up for this game')
    }

    const promoted = await cancelAndPromote(gameId, signup)

    res.status(200).json({
      cancelled: signup,
      promoted,
    })
  }),
)

// DELETE /api/signups/games/:id/:userId — Organiser removes a player
router.delete(
  '/games/:id/:userId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const requesterId = String(req.user._id)
    const gameId = String(req.params.id)
    const targetUserId = String(req.params.userId)

    const game = await Game.findById(gameId)
    if (!game) {
      throw notFound('Game not found')
    }

    if (String(game.organiserId) !== requesterId) {
      throw forbidden('Only the game organiser can remove players')
    }

    const signup = await Signup.findOne({
      gameId,
      playerId: targetUserId,
      status: { $in: ['confirmed', 'waitlisted'] },
    })
    if (!signup) {
      throw notFound('Player is not signed up for this game')
    }

    const promoted = await cancelAndPromote(gameId, signup)

    res.status(200).json({
      cancelled: signup,
      promoted,
    })
  }),
)

export default router