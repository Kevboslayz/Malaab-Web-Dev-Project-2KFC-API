import mongoose from 'mongoose'

// A player or organiser. Games point at a user (organiserId) and signups
// point at a user (playerId), so this is the "who" of every relationship.
//
// String _id, like Venue and Game: the seeded users keep their Phase 1 ids
// (u1…u19) so every seeded game and signup still points at the right person.
const userSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true, // the database itself refuses a second account per address
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@lau\.edu$/, 'Use your @lau.edu address'],
    },
    phone: { type: String, default: '', trim: true, maxlength: 30 },
    preferredSports: { type: [String], default: [] },
    // Only ever a bcrypt hash, never the password. `select: false` means a
    // normal query leaves it out; login asks for it explicitly.
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true, versionKey: false },
)

// Whatever happens, the hash never leaves the server inside a JSON response.
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash
    return ret
  },
})

export const User = mongoose.model('User', userSchema)

// The public shape of a user, used by every response that returns one.
export function toPublicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone ?? '',
    preferredSports: user.preferredSports ?? [],
    createdAt: user.createdAt,
  }
}
