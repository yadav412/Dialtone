import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDialStateProcessor,
  parseDialtoneReading,
} from '../src/shared/dialtoneSerial.js'

test('serial readings validate and preserve the three raw ADC values', () => {
  assert.deepEqual(
    parseDialtoneReading('{"complexity":0,"tone":512,"warmth":1023}'),
    { complexity: 0, tone: 512, warmth: 1023 },
  )
  assert.throws(
    () => parseDialtoneReading('{"complexity":1024,"tone":512,"warmth":0}'),
    /invalid analog dial reading/,
  )
  assert.throws(() => parseDialtoneReading('not-json'), /invalid JSON/)
})

test('dial processor smooths and debounces raw readings before publishing 0-10 values', () => {
  let time = 0
  const updates = []
  const process = createDialStateProcessor((dials) => updates.push(dials), {
    now: () => time,
    smoothing: 1,
    debounceMs: 120,
  })
  const send = (complexity) =>
    process(JSON.stringify({ complexity, tone: 512, warmth: 512 }))

  send(1023)
  assert.equal(updates.length, 0)
  time = 119
  send(1023)
  assert.equal(updates.length, 0)
  time = 120
  send(1023)
  assert.deepEqual(updates.at(-1), { complexity: 10, tone: 5, warmth: 5 })
})

test('dial processor publishes initial physical values even when they are all at the default', () => {
  let time = 0
  const updates = []
  const process = createDialStateProcessor((dials) => updates.push(dials), {
    now: () => time,
    smoothing: 1,
    debounceMs: 120,
  })
  const line = '{"complexity":512,"tone":512,"warmth":512}'

  process(line)
  time = 120
  process(line)

  assert.deepEqual(updates, [{ complexity: 5, tone: 5, warmth: 5 }])
})
