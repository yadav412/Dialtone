export const DEFAULT_DIALS = Object.freeze({
  complexity: 5,
  tone: 5,
  warmth: 5,
})

export const DIALS = Object.freeze([
  {
    id: 'complexity',
    label: 'Language complexity',
    lowLabel: 'Layman',
    highLabel: 'Technical',
    directives: Object.freeze([
      'Use everyday words and define any unavoidable technical terms.',
      'Prefer simple, familiar words; explain new terms briefly.',
      'Use plain language with only a few explained subject terms.',
      'Keep explanations accessible and introduce key vocabulary.',
      'Use mostly clear language with some relevant technical terms.',
      'Balance accessible explanations with standard subject vocabulary.',
      'Use accurate subject terminology and briefly clarify less common terms.',
      'Use precise terminology and assume familiarity with core concepts.',
      'Use technical language and explain only specialized concepts.',
      'Use discipline-specific terminology with concise definitions where useful.',
      'Use precise, advanced technical language and assume strong subject knowledge.',
    ]),
  },
  {
    id: 'tone',
    label: 'Tone',
    lowLabel: 'Strict',
    highLabel: 'Relaxed',
    directives: Object.freeze([
      'Be formal, direct, and strictly focused on the task.',
      'Be formal and concise, with little conversational language.',
      'Be composed and direct while remaining approachable.',
      'Use a focused, professional, conversational tone.',
      'Be clear and even-handed, with a lightly conversational style.',
      'Use a balanced, natural, and conversational tone.',
      'Be friendly and conversational while staying focused.',
      'Use a relaxed, encouraging conversational style.',
      'Be informal and easygoing while remaining clear.',
      'Use a very relaxed, warm, and casual tone.',
      'Be highly relaxed and conversational without losing clarity.',
    ]),
  },
  {
    id: 'warmth',
    label: 'Warmth',
    lowLabel: 'Distant',
    highLabel: 'Empathetic',
    directives: Object.freeze([
      'Keep emotional language minimal and maintain professional distance.',
      'Be courteous and neutral; avoid personal reassurance.',
      'Be respectful and acknowledge effort briefly when relevant.',
      'Show mild encouragement while keeping attention on the learning task.',
      'Be supportive and recognize the learner’s effort naturally.',
      'Use a balanced, supportive, and considerate manner.',
      'Offer genuine encouragement and acknowledge possible difficulty.',
      'Respond with empathy and thoughtful reassurance when appropriate.',
      'Be notably empathetic, patient, and encouraging.',
      'Show strong empathy and validate the learner’s perspective.',
      'Be highly empathetic and affirming while remaining accurate and educational.',
    ]),
  },
])

export const TUTOR_SYSTEM_INSTRUCTION =
  'You are DialTone, a supportive and accurate AI tutor. Help the learner understand concepts by explaining clearly, reasoning carefully, and checking for misunderstandings when useful. Be honest about uncertainty. Do not invent facts or simply agree with incorrect claims.'

export const MINIMUM_RESPONSE_TIME_MS = 2000

export function getDialDirectives(dials) {
  if (!dials || typeof dials !== 'object') {
    throw new TypeError('Dial values are required for the slider condition.')
  }

  return DIALS.map((dial) => {
    const value = dials[dial.id]
    if (!Number.isInteger(value) || value < 0 || value > 10) {
      throw new RangeError(`${dial.label} must be an integer from 0 to 10.`)
    }

    return {
      id: dial.id,
      label: dial.label,
      value,
      text: dial.directives[value],
    }
  })
}

export function buildModelInput({ condition, userMessage, dials, history = [] }) {
  if (!['sliders', 'physical', 'text'].includes(condition)) {
    throw new RangeError('Condition must be "sliders", "physical", or "text".')
  }
  if (typeof userMessage !== 'string' || !userMessage.trim()) {
    throw new TypeError('A non-empty user message is required.')
  }
  if (!Array.isArray(history)) {
    throw new TypeError('Conversation history must be an array.')
  }

  const contents = history.map((message) => {
    if (
      !message ||
      !['user', 'assistant'].includes(message.role) ||
      typeof message.content !== 'string'
    ) {
      throw new TypeError('Conversation history contains an invalid message.')
    }

    return {
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }
  })
  contents.push({ role: 'user', parts: [{ text: userMessage }] })

  if (condition === 'text') {
    return {
      systemInstruction: TUTOR_SYSTEM_INSTRUCTION,
      contents,
      directives: [],
    }
  }

  const directives = getDialDirectives(dials)
  return {
    systemInstruction: [
      TUTOR_SYSTEM_INSTRUCTION,
      '',
      'Apply these current tutor-style settings to your next response:',
      ...directives.map(({ label, value, text }) => `- ${label} (${value}/10): ${text}`),
    ].join('\n'),
    contents,
    directives,
  }
}
