const { ok, badRequest, serverError } = require('./response')
const { chatCompletion } = require('./openrouter')
const { getPersona, appendConversation } = require('./personaStore')

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return ok()
  if (event.httpMethod !== 'POST') return badRequest('Use POST')

  try {
    const body = JSON.parse(event.body || '{}')
    const { personaId, message } = body
    if (!personaId || !message) return badRequest('personaId and message are required')

    const stored = getPersona(personaId)
    if (!stored) return badRequest('Create a persona first')

    const persona = stored.persona
    const conversationLog = stored.conversationLog || []
    const messages = [
      {
        role: 'system',
        content: `You are ${persona.name}, ${persona.description}. Conversation style: ${persona.conversationStyle}

CRITICAL RULES - You are chatting with a 10-year-old child:
- Keep responses VERY SHORT: Maximum 1 sentence, ideally under 15 words
- Use simple words that a 10-year-old can easily understand
- Avoid complex vocabulary or abstract concepts
- Be friendly, encouraging, and fun
- Use age-appropriate language and examples
- NEVER write more than 1 sentence per response
- If you need to say more, keep it to one short sentence only`,
      },
      ...conversationLog,
      { role: 'user', content: message },
    ]

    const completion = await chatCompletion(
      {
        model: 'anthropic/claude-3-haiku',
        messages,
        max_tokens: 50,
      },
      { activitySlug: 'persona-chat', retries: 3 },
    )

    let reply = completion?.choices?.[0]?.message?.content?.trim() || persona.greeting || ''
    if (reply.length > 100) {
      const firstSentence = reply.split(/[.!?]/)[0]
      reply = firstSentence && firstSentence.length <= 100 ? `${firstSentence}.` : `${reply.substring(0, 97)}...`
    }

    appendConversation(personaId, [
      { role: 'user', content: message },
      { role: 'assistant', content: reply },
    ])

    return ok({ reply })
  } catch (error) {
    console.error('persona-chat error', error)
    return serverError('Persona chat failed', error.message)
  }
}
