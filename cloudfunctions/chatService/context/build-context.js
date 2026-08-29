function validMessage(message) {
  return message
    && ['user', 'assistant'].includes(message.role)
    && typeof message.content === 'string'
    && message.content.trim()
}

function buildContext({
  systemPrompt,
  memories = [],
  messages = [],
  maxMemories = 5,
  maxMessages = 16,
}) {
  const selectedMemories = memories
    .filter((memory) => memory && typeof memory.content === 'string' && memory.content.trim())
    .sort((left, right) => (right.importance || 0) - (left.importance || 0))
    .slice(0, maxMemories)

  let systemContent = systemPrompt
  if (selectedMemories.length) {
    const memoryLines = selectedMemories.map((memory) => `- ${memory.content.trim()}`).join('\n')
    systemContent += `\n\n以下是用户允许小星记住的信息。只在自然相关时使用，不要逐条复述：\n${memoryLines}`
  }

  const recentMessages = messages
    .filter(validMessage)
    .slice(-maxMessages)
    .map(({ role, content }) => ({ role, content: content.trim() }))

  return [{ role: 'system', content: systemContent }, ...recentMessages]
}

module.exports = { buildContext }
