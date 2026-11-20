import mongoose from 'mongoose'

// Venues are reference data: nobody creates, edits or deletes them from the
// app. String _id keeps Phase 1 links like /venues/v1 working unchanged.
const venueSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    sport: { type: String, required: true, enum: ['Football', 'Basketball', 'Padel'] },
    maxPlayers: { type: Number, required: true, min: 1 },
    surface: { type: String, required: true },
    floodlights: { type: Boolean, default: false },
    pricePerHour: { type: Number, required: true, min: 0 },
    format: { type: String, default: '' },
    amenities: { type: [String], default: [] },
    hours: { type: String, default: '' },
    pitches: { type: Number, default: 1, min: 1 },
  },
  { timestamps: true, versionKey: false },
)

export const Venue = mongoose.model('Venue', venueSchema)
