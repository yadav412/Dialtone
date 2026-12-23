import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildModelInput,
  DIALS,
  getDialDirectives,
  TUTOR_SYSTEM_INSTRUCTION,
} from '../src/shared/tutorConfig.js'

test('each slider has 11 fixed directives indexed from 0 to 10', () => {
  assert.equal(DIALS.length, 3)
  for (const dial of DIALS) {
    assert.equal(dial.directives.length, 11)
    assert.ok(dial.directives.every((directive) => typeof directive === 'string' && directive.length > 0))
  }

  const directives = getDialDirectives({ complexity: 0, tone: 5, warmth: 10 })
  assert.deepEqual(directives.map(({ value }) => value), [0, 5, 10])
  assert.equal(directives[0].text, DIALS[0].directives[0])
  assert.equal(directives[2].text, DIALS[2].directives[10])
})

test('slider mode maps dial levels to instructions in the shared system prompt', () => {
  const request = buildModelInput({
    condition: 'sliders',
    userMessage: 'Explain photosynthesis.',
    dials: { complexity: 2, tone: 6, warmth: 8 },
  })

  assert.equal(request.directives.length, 3)
  assert.match(request.systemInstruction, /Language complexity \(2\/10\)/)
  assert.match(request.systemInstruction, /Tone \(6\/10\)/)
  assert.match(request.systemInstruction, /Warmth \(8\/10\)/)
  assert.equal(request.contents.at(-1).parts[0].text, 'Explain photosynthesis.')
})

test('physical knobs use the same directives and prompt as on-screen sliders', () => {
  const input = {
    userMessage: 'Explain photosynthesis.',
    dials: { complexity: 2, tone: 6, warmth: 8 },
  }
  const sliders = buildModelInput({ ...input, condition: 'sliders' })
  const physical = buildModelInput({ ...input, condition: 'physical' })

  assert.deepEqual(physical, sliders)
})

test('text mode sends the exact user text without dial directives', () => {
  const userMessage = '  Please explain it simply.\nUse an example.  '
  const request = buildModelInput({
    condition: 'text',
    userMessage,
    dials: { complexity: -1, tone: 15, warmth: 3 },
    history: [{ role: 'assistant', content: 'What would you like to learn?' }],
  })

  assert.equal(request.systemInstruction, TUTOR_SYSTEM_INSTRUCTION)
  assert.deepEqual(request.directives, [])
  assert.equal(request.contents[0].role, 'model')
  assert.equal(request.contents.at(-1).parts[0].text, userMessage)
})

test('invalid slider levels are rejected', () => {
  assert.throws(
    () => getDialDirectives({ complexity: 11, tone: 5, warmth: 5 }),
    /integer from 0 to 10/,
  )
})
