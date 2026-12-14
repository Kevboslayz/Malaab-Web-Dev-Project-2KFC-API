import { Router } from 'express'
import mongoose from 'mongoose'
import { User, toPublicUser } from '../models/User.js'
import { Game } from '../models/Game.js'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { badRequest, conflict } from '../utils/AppError.js'
import { cleanSports, validateProfile } from '../utils/validateUser.js'

// Everything under /api/me is about the signed-in user and nobody else.
// There is no :id in these paths on purpose: the user always comes from the
// token (req.user), so it is impossible to ask for someone else's account.
const router = Router()
router.use(requireAuth)

// The signups collection belongs to Francois's Signup model. These routes
// only READ it, through the raw collection, the same way rosterStats does.
const signupsCollection = () => mongoose.connection.db.collection('signups')
const ACTIVE = ['confirmed', 'waitlisted']

// GET /api/me — who am I? The front end calls this on load to restore a session.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.status(200).json(toPublicUser(req.user))
  }),
)

// PATCH /api/me — change my name, phone or sports. Email and password are not
// editable here. 200 user · 400 invalid fields
router.patch(
  '/',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {}
    if ('email' in body || 'password' in body || 'passwordHash' in body) {
      throw badRequest('Email and password cannot be changed here')
    }

    const errors = validateProfile(body, { partial: true })
    if (Object.keys(errors).length > 0) throw badRequest('Check the highlighted fields', errors)

    // Only these three fields can ever be written, whatever else is sent.
    const update = {}
    if (body.name !== undefined) update.name = String(body.name).trim()
    if (body.phone !== undefined) update.phone = String(body.phone).trim()
    if (body.preferredSports !== undefined)
      update.preferredSports = cleanSports(body.preferredSports)

    // Update, then read back the saved version to return it.
    await User.updateOne({ _id: req.user._id }, update, { runValidators: true })
    const user = await User.findById(req.user._id).lean()
    res.status(200).json(toPublicUser(user))
  }),
)

// DELETE /api/me — close my account. 204 · 409 if I still organise or play in
// upcoming games (leaving them first lets the queue promote people properly).
router.delete(
  '/',
  asyncHandler(async (req, res) => {
    const me = req.user._id

    const organising = await Game.exists({
      organiserId: me,
      status: 'open',
      startsAt: { $gte: new Date() },
    })
    if (organising) {
      throw conflict('Cancel the games you organise before closing your account')
    }

    const playing = await signupsCollection().findOne({ playerId: me, status: { $in: ACTIVE } })
    if (playing) {
      throw conflict('Drop out of your games before closing your account')
    }

    await User.deleteOne({ _id: me })
    res.status(204).end()
  }),
)

// GET /api/me/signups — the Playing page: every game I am in or queuing for,
// with the game, its venue, its organiser and my place in the queue.
router.get(
  '/signups',
  asyncHandler(async (req, res) => {
    const me = req.user._id
    const mine = await signupsCollection()
      .find({ playerId: me, status: { $in: ACTIVE } })
      .toArray()
    if (mine.length === 0) return res.status(200).json([])

    const games = await Game.find({ _id: { $in: mine.map((s) => s.gameId) } })
      .populate('venueId', 'name area sport')
      .populate('organiserId', 'name')
      .lean()
    const gamesById = new Map(games.map((game) => [game._id, game]))

    const rows = await Promise.all(
      mine.map(async (signup) => {
        const game = gamesById.get(signup.gameId)
        if (!game) return null

        // Queue position is never stored: it is 1 + the number of people
        // waiting for the same game who arrived before me.
        let queuePosition = null
        if (signup.status === 'waitlisted') {
          const ahead = await signupsCollection().countDocuments({
            gameId: signup.gameId,
            status: 'waitlisted',
            signedUpAt: { $lt: signup.signedUpAt },
          })
          queuePosition = ahead + 1
        }

        return {
          _id: String(signup._id),
          status: signup.status,
          signedUpAt: signup.signedUpAt,
          queuePosition,
          game: {
            _id: game._id,
            sport: game.sport,
            level: game.level,
            startsAt: game.startsAt,
            durationMinutes: game.durationMinutes,
            status: game.status,
            venue: game.venueId && typeof game.venueId === 'object' ? game.venueId : null,
            organiser:
              game.organiserId && typeof game.organiserId === 'object' ? game.organiserId : null,
          },
        }
      }),
    )

    res.status(200).json(rows.filter(Boolean))
  }),
)

export default router
