import { Router } from 'express'
import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import { rateLimit } from 'express-rate-limit'
import { User, toPublicUser } from '../models/User.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { AppError, badRequest, conflict, unauthorized } from '../utils/AppError.js'
import { signToken } from '../utils/tokens.js'
import { cleanSports, validateRegistration } from '../utils/validateUser.js'

const router = Router()

// bcrypt "cost": each +1 doubles the work. 12 takes a fraction of a second,
// which is nothing for one sign-in but very slow for someone guessing millions.
const SALT_ROUNDS = 12

// Used when the email is unknown, so a wrong email takes as long as a wrong
// password and the timing does not reveal which addresses have accounts.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS)

// Stricter than the app-wide limiter: 10 sign-in attempts per 15 minutes.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'Too many sign-in attempts. Wait a few minutes and try again.')),
})

// POST /api/auth/register — create an account and sign it in.
// 201 { token, user } · 400 invalid fields · 409 email already used
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {}
    const errors = validateRegistration(body)
    if (Object.keys(errors).length > 0) {
      throw badRequest('Check the highlighted fields', errors)
    }

    const email = String(body.email).trim().toLowerCase()
    if (await User.exists({ email })) {
      throw conflict('An account already uses this address', {
        email: 'An account already uses this address. Sign in instead.',
      })
    }

    // Hash first; the plain password is never stored or logged.
    const passwordHash = await bcrypt.hash(body.password, SALT_ROUNDS)

    // If two sign-ups with the same email race past the check above, the
    // unique index on email makes the second insert fail with code 11000,
    // which the error handler turns into 409.
    const user = await User.create({
      _id: `u${new mongoose.Types.ObjectId().toString()}`,
      name: String(body.name).trim(),
      email,
      phone: String(body.phone ?? '').trim(),
      preferredSports: cleanSports(body.preferredSports),
      passwordHash,
    })

    res.status(201).json({ token: signToken(user._id), user: toPublicUser(user) })
  }),
)

// POST /api/auth/login — exchange email + password for a token.
// 200 { token, user } · 400 missing fields · 401 wrong email or password
router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email ?? '')
      .trim()
      .toLowerCase()
    const password = req.body?.password
    if (!email || typeof password !== 'string' || !password) {
      throw badRequest('Enter your email and password')
    }

    // passwordHash is hidden by default (select: false), so ask for it here.
    const user = await User.findOne({ email }).select('+passwordHash')
    const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH)

    // Same 401 and same message whichever half was wrong, so a stranger
    // cannot use this form to find out whether an address has an account.
    if (!user || !matches) {
      throw unauthorized('That email and password do not match')
    }

    res.status(200).json({ token: signToken(user._id), user: toPublicUser(user) })
  }),
)

export default router
