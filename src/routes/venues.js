import { Router } from 'express'
import { Venue } from '../models/Venue.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { notFound } from '../utils/AppError.js'

const router = Router()

// GET /api/venues — public reference data. Optional ?sport= and ?area= filters.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {}
    if (req.query.sport) filter.sport = String(req.query.sport)
    if (req.query.area) filter.area = new RegExp(String(req.query.area), 'i')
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
