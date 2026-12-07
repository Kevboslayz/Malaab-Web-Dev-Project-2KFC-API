import { Router } from 'express'
import venues from './venues.js'
import games from './games.js'
import signups, { gameSignupRoutes } from './signups.js'
import auth from './auth.js'
import me from './me.js'

const router = Router()

router.use('/venues', venues)
router.use('/games', games)
router.use('/games', gameSignupRoutes)
router.use('/signups', signups)
router.use('/auth', auth)
router.use('/me', me)

// Other members mount their routes here as they land:
//   router.use('/signups', signups)  — Francois
export default router
