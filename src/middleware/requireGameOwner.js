import { Game } from '../models/Game.js'
import { forbidden, notFound } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const requireGameOwner = asyncHandler(async (req, _res, next) => {
  const game = await Game.findById(req.params.id)
  if (!game) throw notFound('Game not found')
  if (String(game.organiserId) !== String(req.user._id)) {
    throw forbidden('Only the organiser can change this game')
  }

  req.game = game
  next()
})
