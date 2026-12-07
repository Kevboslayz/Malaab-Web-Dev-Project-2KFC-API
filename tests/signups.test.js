import { test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'

process.env.JWT_SECRET = 'test-secret-only-for-signup-tests'
const [{ createApp }, { Game }] = await Promise.all([
  import('../src/app.js'),
  import('../src/models/Game.js'),
])
const app = createApp()
const originalGameFindById = Game.findById

// These run without a database: authentication is checked before any query.
const joinPaths = ['/api/signups/games/g1', '/api/games/g1/signups']

for (const path of joinPaths) {
  test(`POST ${path} without a token is JSON 401`, async () => {
    const res = await request(app).post(path).send({}).expect(401)
    assert.equal(res.body.status, 401)
    assert.match(res.headers['content-type'], /application\/json/)
  })

  test(`POST ${path} with a raw id as token is JSON 401`, async () => {
    const res = await request(app)
      .post(path)
      .set('Authorization', 'Bearer u2')
      .send({})
      .expect(401)
    assert.equal(res.body.status, 401)
  })
}

test('DELETE /api/signups/:id without a token is JSON 401', async () => {
  const res = await request(app).delete('/api/signups/g1-s1').expect(401)
  assert.equal(res.body.status, 401)
})

test('GET /api/games/:id/signups is mounted (no 404 without a database)', async () => {
  Game.findById = () => ({ lean: async () => null })
  try {
    const res = await request(app).get('/api/games/g1/signups').expect(404)
    assert.equal(res.body.message, 'Game not found')
  } finally {
    Game.findById = originalGameFindById
  }
})
