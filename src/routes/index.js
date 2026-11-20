import { Router } from 'express'
import venues from './venues.js'
import games from './games.js'

const router = Router()

router.use('/venues', venues)
router.use('/games', games)

// Other members mount their routes here as they land:
//   router.use('/auth', auth)        — Keven
//   router.use('/me', me)            — Keven
//   router.use('/signups', signups)  — Francois
export default router
