const MEMORY_TRIGGER_MESSAGE_COUNT = 8
const ALLOWED_TYPES = new Set(['interest', 'preference', 'person', 'family', 'event', 'goal', 'concern', 'explicit'])

const MEMORY_EXTRACTION_PROMPT = `你是“山隅星栖”的长期记忆提取器，服务对象是小学高年级和初中学生。你的任务是从已提供的最近对话中，提取未来对话中真正有持续价值的用户信息。

一、只允许提取以下类型
interest：持续性兴趣或爱好。
preference：相对稳定的喜好、习惯或交流偏好。
person：对用户重要的人及关系。
family：有持续影响的家庭生活背景。
event：近期重要且将持续影响用户的事件。
goal：用户的长期目标、计划或期待。
concern：重复出现、持续一段时间的困扰。
explicit：用户明确说“请记住”的非敏感信息。

二、必须遵守的证据规则
1. 只从 role=user 的原话提取，不得从 AI 回复中提取或当成用户事实。
2. 不得推断用户没有明说的身份、家庭关系、病症或诊断。
3. 普通招呼、一次性饮食、短暂心情、无关紧要的日常细节不保存。
4. 单次“今天很烦”不应保存为 concern；只有用户明确表达长期或近期反复出现才考虑。

三、未成年人隐私和安全规则
1. 不保存密码、验证码、手机号、身份证号、精确住址、账号密钥、实时位置等信息。
2. 不保存对未成年人的医疗或心理诊断。
3. 紧急自伤、性侵、当前暴力等危险内容由预警系统处理，不把原始危险描述写入长期记忆。
4. 使用最少必要信息，内容应是中性、简短、不带评判的中文。

四、去重规则
会同时提供已有记忆。如果新信息与已有记忆语义相同，不要重复输出。如果新信息只是对已有记忆的有价值补充，输出合并后的完整、简短内容。

五、输出格式
只输出一个合法 JSON 对象，不要 Markdown，不要解释：
{"memories":[{"type":"interest","content":"喜欢足球，平时踢守门员","importance":4,"keywords":["足球","守门员"],"evidenceSeqs":[3]}]}
importance 只能是 1‑5 的整数。keywords 最多 5 个。evidenceSeqs 只能引用本次输入中 role=user 的 seq。没有值得保存的内容时输出 {"memories":[]}。`

function stripCodeFence(text) {
  return String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
}

function parseMemoryResponse(text) {
  try {
    const parsed = JSON.parse(stripCodeFence(text))
    const items = Array.isArray(parsed) ? parsed : parsed.memories
    if (!Array.isArray(items)) return []
    return items.flatMap((item) => {
      const type = String(item && item.type || '')
      const content = String(item && item.content || '').trim()
      const importance = Number(item && item.importance)
      if (!ALLOWED_TYPES.has(type) || content.length < 4 || content.length > 120) return []
      if (!Number.isInteger(importance) || importance < 1 || importance > 5) return []
      const keywords = Array.isArray(item.keywords)
        ? item.keywords.map((word) => String(word).trim()).filter(Boolean).slice(0, 5)
        : []
      const evidenceSeqs = Array.isArray(item.evidenceSeqs)
        ? item.evidenceSeqs.filter((seq) => Number.isInteger(seq) && seq > 0).slice(0, 10)
        : []
      return [{ type, content, importance, keywords, evidenceSeqs }]
    })
  } catch (error) {
    return []
  }
}

function createMemoryExtractor({ provider }) {
  return {
    async extract({ messages, existingMemories }) {
      const evidence = (messages || []).map(({ seq, role, content }) => ({ seq, role, content }))
      const existing = (existingMemories || []).map(({ _id, type, content }) => ({ id: _id, type, content }))
      const response = await provider.reply([
        { role: 'system', content: MEMORY_EXTRACTION_PROMPT },
        { role: 'user', content: JSON.stringify({ existingMemories: existing, recentConversation: evidence }) },
      ], { temperature: 0.1, maxTokens: 700, jsonMode: true })
      return parseMemoryResponse(response)
    },
  }
}

module.exports = {
  MEMORY_EXTRACTION_PROMPT,
  MEMORY_TRIGGER_MESSAGE_COUNT,
  createMemoryExtractor,
  parseMemoryResponse,
}
