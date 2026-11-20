import mongoose from 'mongoose'

// Game owns the fields from Phase 1. It is owned by a User (organiserId) and
// points at a Venue (venueId); Francois's Signup model owns the roster.
const gameSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    venueId: { type: String, ref: 'Venue', required: true },
    organiserId: { type: String, ref: 'User', required: true },
    sport: { type: String, required: true, enum: ['Football', 'Basketball', 'Padel'] },
    level: { type: String, required: true, enum: ['Casual', 'Competitive'] },
    startsAt: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, min: 1 },
    playersNeeded: { type: Number, required: true, min: 1 },
    costPerPlayer: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '' },
    status: {
      type: String,
      required: true,
      enum: ['open', 'cancelled', 'played'],
      default: 'open',
    },
  },
  { timestamps: true, versionKey: false },
)

gameSchema.index({ startsAt: 1, status: 1 })

export const Game = mongoose.model('Game', gameSchema)
