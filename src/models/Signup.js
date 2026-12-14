import mongoose from 'mongoose'

// Signup owns the game roster and waitlist. It links a User (playerId)
// to a Game (gameId) using the project's String ID convention.
const signupSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    gameId: { type: String, ref: 'Game', required: true },
    playerId: { type: String, ref: 'User', required: true },
    status: {
      type: String,
      required: true,
      enum: ['confirmed', 'waitlisted', 'cancelled'],
      default: 'confirmed',
    },
    signedUpAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false },
)

signupSchema.index({ gameId: 1, status: 1, signedUpAt: 1 })
signupSchema.index({ gameId: 1, playerId: 1 })

export const Signup = mongoose.model('Signup', signupSchema)
