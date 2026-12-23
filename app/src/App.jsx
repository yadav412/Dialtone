import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { DIALS, DEFAULT_DIALS } from './shared/tutorConfig.js'
import { connectToDialtone } from './shared/dialtoneSerial.js'
import './App.css'

const query = new URLSearchParams(window.location.search)
const experimenterMode = query.get('experimenter') === '1'
const conditionParameter = query.get('condition')
const configuredCondition =
  ['text', 'sliders', 'physical'].includes(conditionParameter)
    ? conditionParameter
    : import.meta.env.VITE_STUDY_CONDITION === 'text'
      ? 'text'
      : 'sliders'

function createSessionId() {
  return window.crypto?.randomUUID?.() ?? `session-${Date.now()}`
}

export function DialControl({ dial, value, onChange, disabled, physical }) {
  return (
    <div className="dial-control">
      <div className="dial-heading">
        {physical
          ? <span id={`dial-label-${dial.id}`}>{dial.label}</span>
          : <label htmlFor={`dial-${dial.id}`}>{dial.label}</label>}
        <output htmlFor={physical ? undefined : `dial-${dial.id}`} className="dial-value">
          {value}
        </output>
      </div>
      {physical ? (
        <div
          className="physical-dial"
          role="meter"
          aria-labelledby={`dial-label-${dial.id}`}
          aria-valuemin={0}
          aria-valuemax={10}
          aria-valuenow={value}
          aria-valuetext={`${value} of 10`}
        >
          <svg className="dial-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="dial-ring-track" cx="50" cy="50" r="42" />
            <circle
              className="dial-ring-progress"
              cx="50"
              cy="50"
              r="42"
              style={{ strokeDasharray: `${value * 19.792} 263.894` }}
            />
          </svg>
          <span className="dial-knob" aria-hidden="true">
            <span className="dial-pointer" style={{ transform: `rotate(${-135 + value * 27}deg)` }} />
          </span>
        </div>
      ) : (
        <input
          id={`dial-${dial.id}`}
          type="range"
          min="0"
          max="10"
          step="1"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-valuetext={`${value} of 10`}
        />
      )}
      <div className="dial-endpoints" aria-hidden="true">
        <span>{dial.lowLabel}</span>
        <span>{dial.highLabel}</span>
      </div>
    </div>
  )
}

export function TutorMessage({ content }) {
  return <div className="markdown-content"><ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown></div>
}

function App() {
  const [condition, setCondition] = useState(configuredCondition)
  const [participantId, setParticipantId] = useState('')
  const [dials, setDials] = useState(DEFAULT_DIALS)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [apiStatus, setApiStatus] = useState('checking')
  const [hasSessionActivity, setHasSessionActivity] = useState(false)
  const [pendingDialWrites, setPendingDialWrites] = useState(0)
  const [dialLogFailed, setDialLogFailed] = useState(false)
  const [hardwareStatus, setHardwareStatus] = useState('disconnected')
  const [hardwareError, setHardwareError] = useState('')
  const [sessionId] = useState(createSessionId)
  const chatEndRef = useRef(null)
  const dialLogQueue = useRef(Promise.resolve())
  const dialsRef = useRef(DEFAULT_DIALS)
  const hardwareDisconnect = useRef(null)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, isSending])

  useEffect(() => {
    let active = true

    async function checkApiStatus() {
      try {
        const response = await fetch('/api/health')
        if (!response.ok) throw new Error('API health check failed.')
        const status = await response.json()
        if (active) setApiStatus(status.configured ? 'ready' : 'missing-key')
      } catch {
        if (active) setApiStatus('offline')
      }
    }

    checkApiStatus()
    return () => {
      active = false
    }
  }, [])

  function updateDial(id, value, inputModality = 'sliders') {
    const oldValue = dialsRef.current[id]
    if (oldValue === value) return

    const nextDials = { ...dialsRef.current, [id]: value }
    dialsRef.current = nextDials
    setDials(nextDials)
    setHasSessionActivity(true)
    setPendingDialWrites((pending) => pending + 1)

    dialLogQueue.current = dialLogQueue.current
      .then(async () => {
        const response = await fetch('/api/dial-change', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            participantId: participantId.trim(),
            condition: inputModality,
            dial: id,
            oldValue,
            newValue: value,
          }),
        })
        const result = await response.json()
        if (!response.ok) {
          throw new Error(result.error || 'Unable to save the dial change.')
        }
      })
      .catch((requestError) => {
        setDialLogFailed(true)
        setError(
          requestError.message ||
            'The dial change could not be saved. Stop this session and check the local log.',
        )
      })
      .finally(() => {
        setPendingDialWrites((pending) => Math.max(0, pending - 1))
      })
  }

  function changeCondition(nextCondition) {
    if (
      nextCondition === condition ||
      isSending ||
      pendingDialWrites > 0 ||
      dialLogFailed ||
      hardwareStatus === 'connected' ||
      hardwareStatus === 'connecting'
    ) return
    setCondition(nextCondition)
    setMessages([])
    setDraft('')
    setError('')
  }

  async function connectHardware() {
    setHardwareStatus('connecting')
    setHardwareError('')

    try {
      hardwareDisconnect.current = await connectToDialtone(
        (nextDials) => {
          for (const dial of DIALS) {
            updateDial(dial.id, nextDials[dial.id], 'physical')
          }
        },
        (disconnectError) => {
          hardwareDisconnect.current = null
          setHardwareStatus('error')
          setHardwareError(disconnectError.message)
        },
      )
      setHardwareStatus('connected')
    } catch (connectionError) {
      hardwareDisconnect.current = null
      setHardwareStatus('error')
      setHardwareError(connectionError.message || 'Unable to connect to the DialTone device.')
    }
  }

  async function disconnectHardware() {
    if (!hardwareDisconnect.current) return
    setHardwareStatus('disconnecting')
    try {
      await hardwareDisconnect.current()
      hardwareDisconnect.current = null
      setHardwareStatus('disconnected')
      setHardwareError('')
    } catch (disconnectError) {
      setHardwareStatus('error')
      setHardwareError(disconnectError.message || 'Unable to close the serial connection.')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (
      !draft.trim() ||
      !participantId.trim() ||
      isSending ||
      pendingDialWrites > 0 ||
      dialLogFailed
    ) return

    setHasSessionActivity(true)
    setIsSending(true)
    setError('')

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          participantId: participantId.trim(),
          condition,
          userMessage: draft,
          dials,
          history: messages.map(({ role, content }) => ({ role, content })),
        }),
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || `The tutor request failed (${response.status}).`)
      }

      if (typeof result.response !== 'string' || !result.response.trim()) {
        throw new Error('The tutor returned an empty response. Please try again.')
      }

      setMessages((current) => [
        ...current,
        { role: 'user', content: draft },
        {
          role: 'assistant',
          content: result.response,
          latency: result.latency,
        },
      ])
      setDraft('')
    } catch (requestError) {
      setError(requestError.message || 'Unable to reach the tutor. Please try again.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="DialTone home">
          <span className="brand-mark" aria-hidden="true">D</span>
          <span>DialTone</span>
        </a>
        <div className="topbar-status">
          <span className={`status-dot ${apiStatus}`} aria-hidden="true" />
          <span>
            {apiStatus === 'ready'
              ? 'Gemini ready'
              : apiStatus === 'missing-key'
                ? 'Gemini key needed'
                : apiStatus === 'offline'
                  ? 'Tutor API unavailable'
                  : 'Checking Gemini'}
          </span>
        </div>
      </header>

      <section className="page-heading" aria-labelledby="page-title">
        <p className="eyebrow">YOUR LEARNING SPACE</p>
        <h1 id="page-title">Learn at your pace.</h1>
        <p className="page-subtitle">
          Ask a question and shape how your AI tutor explains it.
        </p>
      </section>

      <div className="study-layout">
        <aside className="controls-column" aria-label="Tutor controls">
          <section className="panel experiment-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">SESSION SETUP</p>
                <h2>Study session</h2>
              </div>
              <span className="setup-icon" aria-hidden="true">01</span>
            </div>
            <label className="field-label" htmlFor="participant-id">
              Anonymous participant ID
            </label>
            <input
              id="participant-id"
              className="text-field participant-field"
              type="text"
              autoComplete="off"
              maxLength={32}
              placeholder="For example, P012"
              value={participantId}
              disabled={hasSessionActivity}
              onChange={(event) => setParticipantId(event.target.value)}
              aria-describedby="participant-help"
            />
            <p className="field-help" id="participant-help">
              Use your assigned study ID. Do not enter a name.
            </p>
          </section>

          {experimenterMode && (
            <section className="panel mode-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">EXPERIMENTER CONTROL</p>
                  <h2>Input condition</h2>
                </div>
              </div>
              <div className="condition-switch" aria-label="Select study condition">
                <button
                  type="button"
                  className={condition === 'sliders' ? 'condition-option selected' : 'condition-option'}
                  aria-pressed={condition === 'sliders'}
                  disabled={
                    isSending ||
                    pendingDialWrites > 0 ||
                    dialLogFailed ||
                    hardwareStatus === 'connected' ||
                    hardwareStatus === 'connecting'
                  }
                  onClick={() => changeCondition('sliders')}
                >
                  Sliders
                </button>
                <button
                  type="button"
                  className={condition === 'text' ? 'condition-option selected' : 'condition-option'}
                  aria-pressed={condition === 'text'}
                  disabled={
                    isSending ||
                    pendingDialWrites > 0 ||
                    dialLogFailed ||
                    hardwareStatus === 'connected' ||
                    hardwareStatus === 'connecting'
                  }
                  onClick={() => changeCondition('text')}
                >
                  Text prompt
                </button>
                <button
                  type="button"
                  className={condition === 'physical' ? 'condition-option selected' : 'condition-option'}
                  aria-pressed={condition === 'physical'}
                  disabled={
                    isSending ||
                    pendingDialWrites > 0 ||
                    dialLogFailed ||
                    hardwareStatus === 'connected' ||
                    hardwareStatus === 'connecting'
                  }
                  onClick={() => changeCondition('physical')}
                >
                  Physical knobs
                </button>
              </div>
              <p className="field-help">
                Changing conditions starts a fresh conversation. Disconnect the device before switching modes.
              </p>
            </section>
          )}

          {condition === 'physical' && (
            <section className="panel hardware-panel" aria-labelledby="hardware-panel-title">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">HARDWARE INPUT</p>
                  <h2 id="hardware-panel-title">DialTone device</h2>
                </div>
                <span className={`hardware-indicator ${hardwareStatus}`} aria-hidden="true" />
              </div>
              <p className="hardware-status" role="status">
                {hardwareStatus === 'connected'
                  ? 'Connected over USB'
                  : hardwareStatus === 'connecting'
                    ? 'Choose your device…'
                    : hardwareStatus === 'disconnecting'
                      ? 'Disconnecting…'
                      : hardwareStatus === 'error'
                        ? 'Connection error'
                        : 'Not connected'}
              </p>
              {hardwareError && <p className="hardware-error">{hardwareError}</p>}
              <button
                className="hardware-button"
                type="button"
                disabled={
                  !participantId.trim() ||
                  hardwareStatus === 'connecting' ||
                  hardwareStatus === 'disconnecting'
                }
                onClick={hardwareStatus === 'connected' ? disconnectHardware : connectHardware}
              >
                {hardwareStatus === 'connected' ? 'Disconnect device' : 'Connect device'}
              </button>
              {!participantId.trim() && (
                <p className="field-help">Enter your anonymous participant ID before connecting.</p>
              )}
            </section>
          )}

          {condition !== 'text' ? (
            <section className="panel dial-panel" aria-labelledby="dial-panel-title">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">TUTOR STYLE</p>
                  <h2 id="dial-panel-title">
                    {condition === 'physical' ? 'Your dial settings' : 'Adjust your dials'}
                  </h2>
                </div>
                <span className="dial-count">0—10</span>
              </div>
              <p className="panel-description">
                {condition === 'physical'
                  ? 'Turn the connected knobs. Settings apply to the next response.'
                  : 'Changes apply to the next response.'}
              </p>
              <div className="dial-list">
                {DIALS.map((dial) => (
                  <DialControl
                    key={dial.id}
                    dial={dial}
                    value={dials[dial.id]}
                    physical={condition === 'physical'}
                    disabled={
                      condition === 'physical' ||
                      !participantId.trim() ||
                      isSending ||
                      pendingDialWrites > 0 ||
                      dialLogFailed
                    }
                    onChange={(value) => updateDial(dial.id, value)}
                  />
                ))}
              </div>
              <div className="dial-note">
                <span className="note-icon" aria-hidden="true">i</span>
                <p>Your settings guide the tutor’s next answer.</p>
              </div>
            </section>
          ) : (
            <section className="panel text-mode-card">
              <span className="text-mode-icon" aria-hidden="true">Aa</span>
              <p className="eyebrow">TEXT INSTRUCTIONS</p>
              <h2>Say what you need.</h2>
              <p className="panel-description">
                Write your request in your own words. It is sent as written,
                without being converted into dial settings.
              </p>
            </section>
          )}

          <p className="privacy-note">
            Session responses are saved locally for study analysis under your
            participant ID.
          </p>
        </aside>

        <section className="panel chat-panel" aria-label="Tutor conversation">
          <div className="chat-header">
            <div className="tutor-avatar" aria-hidden="true">✦</div>
            <div className="tutor-identity">
              <h2>Your AI tutor</h2>
              <p>Here to help you understand the hard stuff.</p>
            </div>
            <span className="model-badge">GEMINI</span>
          </div>

          <div className="chat-messages" aria-live="polite" aria-relevant="additions">
            {messages.length === 0 ? (
              <div className="welcome-message">
                <span className="welcome-sparkle" aria-hidden="true">✦</span>
                <h3>What are you learning today?</h3>
                <p>
                  Start with a question or tell me what you would like to
                  understand better.
                </p>
                <div className="suggestion-list" aria-label="Example prompts">
                  <button type="button" onClick={() => setDraft('Can you explain a difficult concept step by step?')}>
                    Explain a concept step by step
                  </button>
                  <button type="button" onClick={() => setDraft('Can you give me an example to help me understand?')}>
                    Give me an example
                  </button>
                </div>
              </div>
            ) : (
              messages.map((message, index) => (
                <article
                  className={`message-row ${message.role === 'user' ? 'user-row' : 'assistant-row'}`}
                  key={`${message.role}-${index}`}
                >
                  {message.role === 'assistant' && (
                    <span className="message-avatar" aria-hidden="true">✦</span>
                  )}
                  <div className="message-content">
                    <p className="message-author">
                      {message.role === 'user' ? 'You' : 'Your tutor'}
                    </p>
                    <div className="message-bubble">
                      {message.role === 'assistant'
                        ? <TutorMessage content={message.content} />
                        : <p>{message.content}</p>}
                    </div>
                    {message.latency && (
                      <p className="message-meta">
                        Response time {((message.latency.paddedMs ?? 0) / 1000).toFixed(1)}s
                      </p>
                    )}
                  </div>
                </article>
              ))
            )}
            {isSending && (
              <div className="message-row assistant-row" role="status" aria-label="Tutor is thinking">
                <span className="message-avatar" aria-hidden="true">✦</span>
                <div className="message-content">
                  <p className="message-author">Your tutor</p>
                  <div className="message-bubble typing-indicator">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {error && (
            <div className="request-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
                ×
              </button>
            </div>
          )}

          <form className="composer" onSubmit={handleSubmit}>
            <label className="visually-hidden" htmlFor="message-input">
              {condition === 'text' ? 'Type your instruction or question' : 'Ask your tutor a question'}
            </label>
            <textarea
              id="message-input"
              rows="1"
              maxLength={12000}
              placeholder={
                condition === 'text'
                  ? 'Tell your tutor what you need…'
                  : 'Ask your tutor anything…'
              }
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  event.currentTarget.form.requestSubmit()
                }
              }}
            />
            <button
              className="send-button"
              type="submit"
              disabled={
                !participantId.trim() ||
                !draft.trim() ||
                isSending ||
                pendingDialWrites > 0 ||
                dialLogFailed
              }
              aria-label={isSending ? 'Sending message' : 'Send message'}
            >
              <span aria-hidden="true">↑</span>
            </button>
            <p className="composer-hint">
              {!participantId.trim()
                ? 'Enter your anonymous participant ID to begin.'
                : 'Press Enter to send · Shift + Enter for a new line'}
            </p>
          </form>
        </section>
      </div>
      <footer className="page-footer">
        <span>DialTone study prototype</span>
        <span>Powered by Gemini</span>
      </footer>
    </main>
  )
}

export default App
