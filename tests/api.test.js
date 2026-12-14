import { test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/app.js'

const app = createApp()

test('GET /api/health returns JSON without a database', async () => {
  const res = await request(app).get('/api/health').expect(200)
  assert.equal(res.body.status, 'ok')
  assert.equal(res.body.service, 'malaab-api')
})

test('unknown route returns a JSON 404, never HTML', async () => {
  const res = await request(app).get('/api/does-not-exist').expect(404)
  assert.match(res.headers['content-type'], /application\/json/)
  assert.equal(res.body.status, 404)
  assert.match(res.body.message, /No route for GET/)
})

test('malformed JSON becomes a JSON 400 with a helpful message', async () => {
  const res = await request(app)
    .post('/api/games')
    .set('Content-Type', 'application/json')
    .send('{ bad json')
    .expect(400)
  assert.equal(res.body.status, 400)
  assert.match(res.body.message, /not valid JSON/)
})

test('security headers are present on API responses', async () => {
  const res = await request(app).get('/api/health').expect(200)
  assert.match(res.headers['x-content-type-options'] || '', /nosniff/)
  assert.equal(res.headers['x-frame-options'], 'DENY')
  assert.match(res.headers['cross-origin-resource-policy'] || '', /cross-origin/)
})

test('an oversized body is rejected as JSON 413, not an HTML page', async () => {
  const res = await request(app)
    .post('/api/games')
    .set('Content-Type', 'application/json')
    .send('x'.repeat(1_100_000))
    .expect(413)
  assert.match(res.headers['content-type'], /application\/json/)
  assert.equal(res.body.status, 413)
})

test('an origin that is not allowed is rejected as JSON 403', async () => {
  const res = await request(app)
    .get('/api/health')
    .set('Origin', 'https://evil.example')
    .expect(403)
  assert.equal(res.body.status, 403)
  assert.match(res.body.message, /Origin not allowed/)
})
