import { test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/app.js'

const app = createApp()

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
  // With no database the query fails into the error handler (500), but it must
  // not be a 404 — that would mean the route is not mounted at all.
  const res = await request(app).get('/api/games/g1/signups')
  assert.notEqual(res.status, 404)
})
