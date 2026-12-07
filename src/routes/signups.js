import { Router } from 'express'
import crypto from 'crypto'
import { Game } from '../models/Game.js'
import { Signup } from '../models/Signup.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { badRequest, unauthorized, forbidden, notFound, conflict } from '../utils/AppError.js'

const router = Router()

// Helper: uses req.user once Keven's auth middleware lands, or falls back to
// Authorization: Bearer <userId> / req.body.playerId during local testing.
function getCurrentUserId(req) {
  if (req.user && req.user._id) {
    return String(req.user._id)
  }
  if (req.user && req.user.id) {
    return String(req.user.id)
  }

  const authHeader = req.headers.authorization || ''
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim()
    if (token) {
      return token
    }
  }

  if (req.body && req.body.playerId) {
    return String(req.body.playerId).trim()
  }

  return null
}

// Helper: cancels an active signup, promotes waitlist #1 to confirmed,
// and shifts the remaining waitlist positions down by 1.
async function cancelAndPromote(gameId, targetSignup) {
  const wasConfirmed = targetSignup.status === 'confirmed'
  const removedPosition = targetSignup.position

  targetSignup.status = 'cancelled'
  targetSignup.position = null
  await targetSignup.save()

  if (wasConfirmed) {
    // Find the first person waiting in line (position 1)
    const nextInLine = await Signup.findOne({
      gameId,
      status: 'waitlisted',
    }).sort({ position: 1, createdAt: 1 })

    if (nextInLine) {
      nextInLine.status = 'confirmed'
      nextInLine.position = null
      await nextInLine.save()

      // Shift everyone else on the waitlist up by 1 spot
      const remainingWaitlist = await Signup.find({
        gameId,
        status: 'waitlisted',
      }).sort({ position: 1, createdAt: 1 })

      for (let i = 0; i < remainingWaitlist.length; i++) {
        remainingWaitlist[i].position = i + 1
        await remainingWaitlist[i].save()
      }

      return nextInLine
    }
  } else if (removedPosition !== null) {
    // A waitlisted player left: close the gap in waitlist positions
    const remainingWaitlist = await Signup.find({
      gameId,
      status: 'waitlisted',
    }).sort({ position: 1, createdAt: 1 })

    for (let i = 0; i < remainingWaitlist.length; i++) {
      remainingWaitlist[i].position = i + 1
      await remainingWaitlist[i].save()
    }
  }

  return null
}

// POST /api/signups/games/:id — Join a game (confirmed or waitlisted)
router.post(
  '/games/:id',
  asyncHandler(async (req, res) => {
    const playerId = getCurrentUserId(req)
    if (!playerId) {
      throw unauthorized('Sign in to join a game')
    }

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

    let status = 'confirmed'
    let position = null

    if (confirmedCount >= game.playersNeeded) {
      status = 'waitlisted'
      const waitlistedCount = await Signup.countDocuments({
        gameId,
        status: 'waitlisted',
      })
      position = waitlistedCount + 1
    }

    const signup = await Signup.create({
      _id: `s_${crypto.randomUUID().slice(0, 8)}`,
      gameId,
      playerId,
      status,
      position,
    })

    res.status(201).json(signup)
  }),
)

// DELETE /api/signups/games/:id/me — Current player drops out
router.delete(
  '/games/:id/me',
  asyncHandler(async (req, res) => {
    const playerId = getCurrentUserId(req)
    if (!playerId) {
      throw unauthorized('Sign in to leave a game')
    }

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
  asyncHandler(async (req, res) => {
    const requesterId = getCurrentUserId(req)
    if (!requesterId) {
      throw unauthorized('Sign in to manage the roster')
    }

    const gameId = String(req.params.id)
    const targetUserId = String(req.params.userId)

    const game = await Game.findById(gameId)
    if (!game) {
      throw notFound('Game not found')
    }

    if (game.organiserId !== requesterId) {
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