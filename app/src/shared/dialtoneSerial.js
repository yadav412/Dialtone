const DIAL_IDS = ['complexity', 'tone', 'warmth']
const ADC_MAX = 1023

export function parseDialtoneReading(line) {
  let reading
  try {
    reading = JSON.parse(line)
  } catch {
    throw new Error('The DialTone device sent invalid JSON over serial.')
  }

  if (
    !reading ||
    typeof reading !== 'object' ||
    Array.isArray(reading) ||
    DIAL_IDS.some(
      (id) => !Number.isInteger(reading[id]) || reading[id] < 0 || reading[id] > ADC_MAX,
    )
  ) {
    throw new Error('The DialTone device sent an invalid analog dial reading.')
  }

  return Object.fromEntries(DIAL_IDS.map((id) => [id, reading[id]]))
}

export function createDialStateProcessor(
  onDialState,
  { now = () => performance.now(), smoothing = 0.25, debounceMs = 120 } = {},
) {
  const filtered = {}
  const candidates = { complexity: 5, tone: 5, warmth: 5 }
  const candidateSince = { complexity: 0, tone: 0, warmth: 0 }
  const stable = { complexity: 5, tone: 5, warmth: 5 }
  const initialized = { complexity: false, tone: false, warmth: false }

  return (line) => {
    const reading = parseDialtoneReading(line)
    const timestamp = now()
    let changed = false

    for (const id of DIAL_IDS) {
      filtered[id] =
        filtered[id] === undefined
          ? reading[id]
          : filtered[id] + smoothing * (reading[id] - filtered[id])
      const value = Math.round((filtered[id] * 10) / ADC_MAX)

      if (value !== candidates[id]) {
        candidates[id] = value
        candidateSince[id] = timestamp
      } else if (
        (!initialized[id] || value !== stable[id]) &&
        timestamp - candidateSince[id] >= debounceMs
      ) {
        stable[id] = value
        initialized[id] = true
        changed = true
      }
    }

    if (changed && DIAL_IDS.every((id) => initialized[id])) onDialState({ ...stable })
  }
}

export async function connectToDialtone(onDialState, onDisconnect) {
  if (!('serial' in navigator)) {
    throw new Error('USB serial is not supported in this browser. Use Chrome or Edge on localhost or HTTPS.')
  }

  const port = await navigator.serial.requestPort()
  await port.open({ baudRate: 115200 })
  if (!port.readable) {
    await port.close()
    throw new Error('The selected serial device is not readable.')
  }

  const reader = port.readable.getReader()
  const processor = createDialStateProcessor(onDialState)
  const decoder = new TextDecoder()
  let buffer = ''
  let stopped = false

  const readTask = (async () => {
    let disconnectError
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        let newline
        while ((newline = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, newline).trim()
          buffer = buffer.slice(newline + 1)
          if (line) processor(line)
        }
      }
    } catch (error) {
      if (!stopped) disconnectError = error
    } finally {
      reader.releaseLock()
      if (!stopped) {
        try {
          await port.close()
        } catch (closeError) {
          disconnectError ||= closeError
        }
        onDisconnect(
          disconnectError || new Error('The DialTone serial connection was closed.'),
        )
      }
    }
  })()

  return async () => {
    stopped = true
    await reader.cancel()
    await readTask
    await port.close()
  }
}
