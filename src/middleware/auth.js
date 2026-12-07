import { User } from '../models/User.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { unauthorized } from '../utils/AppError.js'
import { verifyToken } from '../utils/tokens.js'

// AUTHENTICATION: "who are you?"
//
// Put this in front of any route that needs a signed-in user. It reads the
// "Authorization: Bearer <token>" header, checks the token, loads the user
// from the database and puts them on req.user. Anything wrong → 401.
//
// It does NOT decide whether that user is allowed to change a particular
// record — that is authorisation (403), done in each route by loading the
// record and comparing its owner with req.user._id.
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.get('Authorization') || ''
  const [scheme, token] = header.split(' ')
  if (scheme !== 'Bearer' || !token) {
    throw unauthorized('Sign in to continue')
  }

  let payload
  try {
    payload = verifyToken(token)
  } catch (err) {
    if (err.status) throw err // server misconfigured (no JWT_SECRET) → 500
    throw unauthorized(
      err.name === 'TokenExpiredError'
        ? 'Your sign-in has expired. Please sign in again.'
        : 'Your sign-in is not valid. Please sign in again.',
    )
  }

  // The token is genuine, but the account might have been deleted since.
  const user = await User.findById(payload.sub).lean()
  if (!user) throw unauthorized('This account no longer exists. Please sign in again.')

  req.user = user
  next()
})
