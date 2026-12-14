import { test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'

// These checks run without a database: every request below is refused by
// validation or by the auth middleware before any query is made.
process.env.JWT_SECRET = 'test-secret-only-for-tests'
process.env.NODE_ENV = 'test'
const { createApp } = await import('../src/app.js')
const jwt = (await import('jsonwebtoken')).default
const app = createApp()

test('GET /api/me without a token is a JSON 401', async () => {
  const res = await request(app).get('/api/me').expect(401)
  assert.equal(res.body.status, 401)
  assert.match(res.body.message, /Sign in/)
})

test('GET /api/me with a forged token is a JSON 401', async () => {
  const forged = jwt.sign({ sub: 'u1' }, 'not-our-secret')
  const res = await request(app).get('/api/me').set('Authorization', `Bearer ${forged}`).expect(401)
  assert.match(res.body.message, /not valid/)
})

test('GET /api/me with an expired token says so', async () => {
  const expired = jwt.sign(
    { sub: 'u1', exp: Math.floor(Date.now() / 1000) - 60 },
    process.env.JWT_SECRET,
  )
  const res = await request(app)
    .get('/api/me')
    .set('Authorization', `Bearer ${expired}`)
    .expect(401)
  assert.match(res.body.message, /expired/)
})

test('register with bad fields is a 400 that names each field', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Solo', email: 'someone@gmail.com', password: 'short', preferredSports: [] })
    .expect(400)
  assert.equal(res.body.status, 400)
  assert.ok(res.body.details.name)
  assert.ok(res.body.details.email)
  assert.ok(res.body.details.password)
  assert.ok(res.body.details.preferredSports)
})

test('login without a password is a 400', async () => {
  const res = await request(app).post('/api/auth/login').send({ email: 'a@lau.edu' }).expect(400)
  assert.equal(res.body.status, 400)
})
