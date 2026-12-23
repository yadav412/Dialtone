import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'

globalThis.window = { location: { search: '' } }
const server = await createServer({
  configFile: false,
  plugins: [react()],
  server: { middlewareMode: true },
  appType: 'custom',
})
const { DialControl, TutorMessage } = await server.ssrLoadModule('/src/App.jsx')

after(async () => {
  await server.close()
  delete globalThis.window
})

test('physical dial indicators reflect the endpoints and stay read-only', () => {
  const dial = { id: 'tone', label: 'Tone', lowLabel: 'Strict', highLabel: 'Relaxed' }
  for (const [value, angle] of [[0, -135], [10, 135]]) {
    const html = renderToStaticMarkup(createElement(DialControl, { dial, value, physical: true }))
    assert.match(html, /role="meter"/)
    assert.match(html, new RegExp(`aria-valuenow="${value}"`))
    assert.match(html, new RegExp(`rotate\\(${angle}deg\\)`))
    assert.doesNotMatch(html, /type="range"/)
  }
})

test('tutor messages render Markdown without allowing unsafe links or HTML', () => {
  const content = '# Heading\n\n**bold**\n\n- item\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n[bad](javascript:alert(1))\n\n<script>alert(1)</script>'
  const html = renderToStaticMarkup(createElement(TutorMessage, { content }))
  assert.match(html, /<h1>Heading<\/h1>/)
  assert.match(html, /<strong>bold<\/strong>/)
  assert.match(html, /<li>item<\/li>/)
  assert.match(html, /<td>1<\/td>/)
  assert.doesNotMatch(html, /href="javascript:/)
  assert.doesNotMatch(html, /<script>/)
})
