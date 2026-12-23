import { createServer } from 'node:http'
import { appendFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'
import { GoogleGenAI } from '@google/genai'
import {
  buildModelInput,
  DIALS,
  MINIMUM_RESPONSE_TIME_MS,
} from '../src/shared/tutorConfig.js'

const serverDirectory = dirname(fileURLToPath(import.meta.url))
const logDirectory = resolve(serverDirectory, '../data/logs')
const port = Number(process.env.DIALTONE_API_PORT || 3001)
const model = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite'
const temperature = Number(process.env.GEMINI_TEMPERATURE || 0.7)
const geminiTimeoutMs = Number(process.env.GEMINI_TIMEOUT_MS || 60_000)
const apiKey = process.env.GEMINI_API_KEY
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null
const maximumRequestBytes = 1_000_000
const participantIdPattern = /^[A-Za-z0-9_-]{1,32}$/
const sessionIdPattern = /^[A-Za-z0-9_-]{1,80}$/

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DIALTONE_API_PORT must be an integer from 1 to 65535.')
}

if (!Number.isFinite(temperature) || temperature < 0 || temperature > 2) {
  throw new Error('GEMINI_TEMPERATURE must be a number from 0 to 2.')
}

if (!Number.isInteger(geminiTimeoutMs) || geminiTimeoutMs < 1000) {
  throw new Error('GEMINI_TIMEOUT_MS must be an integer of at least 1000.')
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(body))
}

async function readJsonBody(request) {
  const chunks = []
  let totalBytes = 0

  for await (const chunk of request) {
    totalBytes += chunk.length
    if (totalBytes > maximumRequestBytes) {
      const error = new Error('Request body is too large.')
      error.statusCode = 413
      throw error
    }
    chunks.push(chunk)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    const error = new Error('Request body must be valid JSON.')
    error.statusCode = 400
    throw error
  }
}

function validateRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new TypeError('Request body must be a JSON object.')
  }
  if (typeof body.sessionId !== 'string' || !sessionIdPattern.test(body.sessionId)) {
    throw new TypeError('Session ID must contain 1 to 80 letters, numbers, underscores, or hyphens.')
  }
  if (
    typeof body.participantId !== 'string' ||
    !participantIdPattern.test(body.participantId)
  ) {
    throw new TypeError('Enter an anonymous participant ID using letters, numbers, underscores, or hyphens.')
  }
  if (typeof body.userMessage !== 'string' || !body.userMessage.trim()) {
    throw new TypeError('Message cannot be empty.')
  }
  if (body.userMessage.length > 12000) {
    throw new TypeError('Message must be 12,000 characters or fewer.')
  }
  if (!Array.isArray(body.history) || body.history.length > 100) {
    throw new TypeError('Conversation history must contain no more than 100 messages.')
  }
  for (const message of body.history) {
    if (
      !message ||
      !['user', 'assistant'].includes(message.role) ||
      typeof message.content !== 'string' ||
      message.content.length > 12000
    ) {
      throw new TypeError('Conversation history contains an invalid message.')
    }
  }

  return buildModelInput({
    condition: body.condition,
    userMessage: body.userMessage,
    dials: body.dials,
    history: body.history,
  })
}

async function padResponseTime(startedAt) {
  const remaining = MINIMUM_RESPONSE_TIME_MS - (performance.now() - startedAt)
  if (remaining > 0) {
    await new Promise((resolveDelay) => setTimeout(resolveDelay, remaining))
  }
  return Math.round(performance.now() - startedAt)
}

async function writeLog(record) {
  const date = new Date().toISOString().slice(0, 10)
  const logFile = resolve(logDirectory, `${date}.jsonl`)
  await mkdir(logDirectory, { recursive: true })
  await appendFile(logFile, `${JSON.stringify(record)}\n`, 'utf8')
}

function createLogRecord(
  body,
  modelInput,
  requestTimestamp,
  measuredLatencyMs,
  paddedLatencyMs,
) {
  return {
    schemaVersion: 1,
    eventType: 'tutor_response',
    timestamp: new Date().toISOString(),
    requestTimestamp,
    sessionId: body.sessionId,
    participantId: body.participantId,
    condition: body.condition,
    inputModality: body.condition,
    model,
    modelVersion: null,
    temperature,
    request: {
      userMessage: body.userMessage,
      systemInstruction: modelInput.systemInstruction,
      contents: modelInput.contents,
      dials: body.condition === 'text' ? null : body.dials,
      directives: modelInput.directives,
    },
    measuredLatencyMs,
    paddedLatencyMs,
  }
}

async function handleChat(request, response) {
  let body
  let modelInput

  try {
    body = await readJsonBody(request)
    modelInput = validateRequest(body)
  } catch (error) {
    sendJson(response, error.statusCode || 400, { error: error.message })
    return
  }

  if (!ai) {
    sendJson(response, 503, {
      error: 'Gemini is not configured. Add GEMINI_API_KEY to Dialtone/.env and restart the API.',
    })
    return
  }

  const requestTimestamp = new Date().toISOString()
  const startedAt = performance.now()
  let generated

  try {
    generated = await ai.models.generateContent({
      model,
      contents: modelInput.contents,
      config: {
        systemInstruction: modelInput.systemInstruction,
        temperature,
        httpOptions: { timeout: geminiTimeoutMs },
      },
    })
  } catch (error) {
    const measuredLatencyMs = Math.round(performance.now() - startedAt)
    const paddedLatencyMs = await padResponseTime(startedAt)
    console.error('Gemini request failed:', error)
    try {
      await writeLog({
        ...createLogRecord(
          body,
          modelInput,
          requestTimestamp,
          measuredLatencyMs,
          paddedLatencyMs,
        ),
        success: false,
        error: 'gemini_request_failed',
      })
    } catch (logError) {
      console.error('Unable to write the session log:', logError)
      sendJson(response, 500, { error: 'Gemini failed and the session log could not be written.' })
      return
    }
    sendJson(response, 502, { error: 'Gemini could not complete the request. Please try again.' })
    return
  }

  const measuredLatencyMs = Math.round(performance.now() - startedAt)
  const paddedLatencyMs = await padResponseTime(startedAt)
  const responseText = generated.text

  if (typeof responseText !== 'string' || !responseText.trim()) {
    try {
      await writeLog({
        ...createLogRecord(
          body,
          modelInput,
          requestTimestamp,
          measuredLatencyMs,
          paddedLatencyMs,
        ),
        modelVersion: generated.modelVersion || null,
        response: null,
        success: false,
        error: 'empty_model_response',
      })
    } catch (logError) {
      console.error('Unable to write the session log:', logError)
      sendJson(response, 500, { error: 'The tutor returned no text and the session log could not be written.' })
      return
    }
    sendJson(response, 502, { error: 'Gemini returned no text. Please try again.' })
    return
  }

  try {
    await writeLog({
      ...createLogRecord(
        body,
        modelInput,
        requestTimestamp,
        measuredLatencyMs,
        paddedLatencyMs,
      ),
      modelVersion: generated.modelVersion || null,
      response: responseText,
      success: true,
    })
  } catch (error) {
    console.error('Unable to write the session log:', error)
    sendJson(response, 500, {
      error: 'The tutor responded, but the session log could not be saved. Check the local data directory before retrying.',
    })
    return
  }

  sendJson(response, 200, {
    response: responseText,
    model,
    modelVersion: generated.modelVersion || null,
    temperature,
    latency: { measuredMs: measuredLatencyMs, paddedMs: paddedLatencyMs },
  })
}

async function handleDialChange(request, response) {
  let body

  try {
    body = await readJsonBody(request)
  } catch (error) {
    sendJson(response, error.statusCode || 400, { error: error.message })
    return
  }

  if (
    !body ||
    typeof body !== 'object' ||
    typeof body.sessionId !== 'string' ||
    !sessionIdPattern.test(body.sessionId) ||
    typeof body.participantId !== 'string' ||
    !participantIdPattern.test(body.participantId) ||
    !['sliders', 'physical'].includes(body.condition)
  ) {
    sendJson(response, 400, { error: 'Invalid dial-change event.' })
    return
  }

  const dial = DIALS.find(({ id }) => id === body.dial)
  if (
    !dial ||
    !Number.isInteger(body.oldValue) ||
    body.oldValue < 0 ||
    body.oldValue > 10 ||
    !Number.isInteger(body.newValue) ||
    body.newValue < 0 ||
    body.newValue > 10 ||
    body.oldValue === body.newValue
  ) {
    sendJson(response, 400, { error: 'Dial values must change between integer levels 0 and 10.' })
    return
  }

  try {
    await writeLog({
      schemaVersion: 1,
      eventType: 'dial_change',
      timestamp: new Date().toISOString(),
      sessionId: body.sessionId,
      participantId: body.participantId,
      condition: body.condition,
      dial: dial.id,
      oldValue: body.oldValue,
      newValue: body.newValue,
      inputModality: body.condition,
    })
  } catch (error) {
    console.error('Unable to write the dial-change event:', error)
    sendJson(response, 500, { error: 'The dial change could not be saved to the local session log.' })
    return
  }

  sendJson(response, 200, { saved: true })
}

const server = createServer(async (request, response) => {
  if (request.method === 'GET' && request.url === '/api/health') {
    sendJson(response, 200, { configured: Boolean(ai), model })
    return
  }

  if (request.method === 'POST' && request.url === '/api/chat') {
    await handleChat(request, response)
    return
  }

  if (request.method === 'POST' && request.url === '/api/dial-change') {
    await handleDialChange(request, response)
    return
  }

  sendJson(response, 404, { error: 'Not found.' })
})

server.listen(port, '127.0.0.1', () => {
  console.log(`DialTone API listening on http://127.0.0.1:${port}`)
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not set. Add it to Dialtone/.env before sending messages.')
  }
})
