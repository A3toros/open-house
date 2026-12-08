const personas = new Map()

const savePersona = (personaId, persona) => {
  personas.set(personaId, { persona, conversationLog: [] })
}

const getPersona = (personaId) => personas.get(personaId) || null

const appendConversation = (personaId, entries) => {
  const current = personas.get(personaId)
  if (!current) return
  current.conversationLog.push(...entries)
}

module.exports = {
  savePersona,
  getPersona,
  appendConversation,
}
