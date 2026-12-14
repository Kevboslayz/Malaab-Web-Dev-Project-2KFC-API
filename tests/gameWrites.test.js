import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret-only-for-game-write-tests'
process.env.NODE_ENV = 'test'

const { createApp } = await import('../src/app.js')
const { Game } = await import('../src/models/Game.js')
const { Signup } = await import('../src/models/Signup.js')
const { User } = await import('../src/models/User.js')
const { Venue } = await import('../src/models/Venue.js')
const request = (await import('supertest')).default

const app = createApp()
const originalUserFindById = User.findById
const originalVenueFindById = Venue.findById
const originalGameCreate = Game.create
const originalGameFindById = Game.findById
const originalSignupCreate = Signup.create

const users = {
  u1: { _id: 'u1', name: 'Owner' },
  u2: { _id: 'u2', name: 'Other user' },
}
const venues = {
  v1: {
    _id: 'v1',
    name: 'Dekwaneh Sports Club',
    area: 'Dekwaneh',
    sport: 'Football',
    maxPlayers: 14,
  },
  v4: { _id: 'v4', name: 'Padel Point Zalka', area: 'Zalka', sport: 'Padel', maxPlayers: 4 },
}
const games = new Map()
const created = []
const createdSignups = []

function tokenFor(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET)
}

function makeGame(fields) {
  return {
    ...fields,
    toObject() {
      const { toObject: _toObject, save: _save, ...plain } = this
      return plain
    },
    async save() {
      return this
    },
  }
}

User.findById = (id) => ({ lean: async () => users[id] ?? null })
Venue.findById = async (id) => venues[id] ?? null
Game.findById = async (id) => games.get(id) ?? null
Game.create = async (fields) => {
  const game = makeGame(fields)
  games.set(game._id, game)
  created.push(game)
  return game
}
Signup.create = async (fields) => {
  createdSignups.push(fields)
  return fields
}
after(() => {
  User.findById = originalUserFindById
  Venue.findById = originalVenueFindById
  Game.create = originalGameCreate
  Game.findById = originalGameFindById
  Signup.create = originalSignupCreate
})

const validGame = {
  venueId: 'v1',
  level: 'Casual',
  startsAt: new Date(Date.now() + 86_400_000).toISOString(),
  durationMinutes: 90,
  playersNeeded: 10,
  costPerPlayer: 8,
  notes: 'Bring a dark shirt',
}

test('creating a game uses the signed-in user and venue sport, not supplied owner/status', async () => {
  const response = await request(app)
    .post('/api/games')
    .set('Authorization', `Bearer ${tokenFor('u1')}`)
    .send({ ...validGame, organiserId: 'u2', status: 'cancelled' })
    .expect(201)

  assert.equal(response.body.organiserId, 'u1')
  assert.equal(response.body.sport, 'Football')
  assert.equal(response.body.status, 'open')
  assert.equal(response.body.venue._id, 'v1')
  assert.equal(created.at(-1)._id.startsWith('g'), true)
  assert.equal(createdSignups.at(-1).gameId, created.at(-1)._id)
  assert.equal(createdSignups.at(-1).playerId, 'u1')
  assert.equal(createdSignups.at(-1).status, 'confirmed')
})

test('creating a game without a token returns 401', async () => {
  const response = await request(app).post('/api/games').send(validGame).expect(401)
  assert.equal(response.body.status, 401)
})

test('venue capacity is enforced by the API', async () => {
  const response = await request(app)
    .post('/api/games')
    .set('Authorization', `Bearer ${tokenFor('u1')}`)
    .send({ ...validGame, venueId: 'v4', playersNeeded: 5 })
    .expect(400)

  assert.equal(response.body.status, 400)
  assert.match(response.body.details.playersNeeded, /4 players/)
})

test('a different signed-in user cannot update or cancel someone else’s game', async () => {
  const game = makeGame({
    ...validGame,
    _id: 'g-owned',
    organiserId: 'u1',
    sport: 'Football',
    status: 'open',
  })
  games.set(game._id, game)

  const update = await request(app)
    .patch('/api/games/g-owned')
    .set('Authorization', `Bearer ${tokenFor('u2')}`)
    .send({ notes: 'Try to take this game' })
    .expect(403)

  const cancel = await request(app)
    .delete('/api/games/g-owned')
    .set('Authorization', `Bearer ${tokenFor('u2')}`)
    .expect(403)

  assert.equal(update.body.status, 403)
  assert.equal(cancel.body.status, 403)
  assert.equal(game.notes, 'Bring a dark shirt')
  assert.equal(game.status, 'open')
})

test('the owner can edit allowed fields but cannot transfer or cancel through PATCH', async () => {
  const game = makeGame({
    ...validGame,
    _id: 'g-edit',
    organiserId: 'u1',
    sport: 'Football',
    status: 'open',
  })
  games.set(game._id, game)

  const response = await request(app)
    .patch('/api/games/g-edit')
    .set('Authorization', `Bearer ${tokenFor('u1')}`)
    .send({ notes: 'Updated notes', organiserId: 'u2', status: 'cancelled' })
    .expect(200)

  assert.equal(response.body.notes, 'Updated notes')
  assert.equal(game.organiserId, 'u1')
  assert.equal(game.status, 'open')
})

test('the owner cancels a game with DELETE and it remains as cancelled', async () => {
  const game = makeGame({
    ...validGame,
    _id: 'g-cancel',
    organiserId: 'u1',
    sport: 'Football',
    status: 'open',
  })
  games.set(game._id, game)

  await request(app)
    .delete('/api/games/g-cancel')
    .set('Authorization', `Bearer ${tokenFor('u1')}`)
    .expect(204)

  assert.equal(game.status, 'cancelled')
})

test('editing a missing game returns 404', async () => {
  const response = await request(app)
    .patch('/api/games/missing')
    .set('Authorization', `Bearer ${tokenFor('u1')}`)
    .send({ notes: 'No such game' })
    .expect(404)

  assert.equal(response.body.status, 404)
})
