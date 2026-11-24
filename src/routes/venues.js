import { Router } from 'express'
import { Venue } from '../models/Venue.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { notFound } from '../utils/AppError.js'

const router = Router()

// A user-supplied string must never become a raw regular expression: a
// pattern like (a+)+$ can make matching explode on a large collection.
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// GET /api/venues — public reference data. Optional ?sport= and ?area= filters.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {}
    if (req.query.sport) filter.sport = String(req.query.sport)
    if (req.query.area) filter.area = new RegExp(escapeRegex(req.query.area), 'i')
    const venues = await Venue.find(filter).sort({ name: 1 }).lean()
    res.status(200).json(venues)
  }),
)

// GET /api/venues/:id — one reference venue.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const venue = await Venue.findById(req.params.id).lean()
    if (!venue) throw notFound('Venue not found')
    res.status(200).json(venue)
  }),
)

export default router
