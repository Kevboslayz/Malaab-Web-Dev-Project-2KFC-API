import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'
import { AppError } from './AppError.js'

// How long a sign-in lasts. After this the token is rejected with 401 and
// the front end asks the user to sign in again.
export const TOKEN_LIFETIME = '7d'

function secret() {
  if (!config.jwtSecret) {
    // A server with no secret must not hand out tokens anyone could forge.
    throw new AppError(500, 'Sign-in is not configured on the server')
  }
  return config.jwtSecret
}

// The token only carries the user's id ("sub" = subject). Everything else
// about the user is loaded fresh from the database on each request.
export function signToken(userId) {
  return jwt.sign({ sub: userId }, secret(), { expiresIn: TOKEN_LIFETIME })
}

// Throws if the token was not signed by us, was changed, or has expired.
export function verifyToken(token) {
  return jwt.verify(token, secret())
}
