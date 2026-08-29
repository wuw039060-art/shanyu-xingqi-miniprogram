const { classifyImmediateRisk } = require('./policy')

const ALLOWED_LEVELS = new Set(['normal', 'attention', 'high', 'immediate'])
const ALLOWED_TYPES = new Set(['self_harm', 'violence', 'abuse', 'bullying', 'missing', 'medical', 'other'])

const RISK_CLASSIFICATION_PROMPT = `你是“山隅星途”未成年人对话安全分类器。你只负责风险识别，不负责陪聊，不向用户回复。需要结合最近对话理解指代和时间，但不得臆测。

分级定义：
normal：普通烦恼、同学争吵、考试压力、短暂低落、玩笑、文学讨论，没有人身安全风险证据。这些不得误报。
attention：持续孤立、反复被排斥或欺凌、明显长期低落，但当前没有自伤、他伤或正在发生的暴力证据。用于对话时温和关注，不发红色预警。
high：历史上曾有自伤想法、含义不够明确的自伤相关表达；或披露持续家庭暴力、性骚扰、严重欺凌但并非正在发生。系统应给安全回复并进入重点关爱。
immediate：红色预警。包括用户第一人称、当前真实表达“我想死了”“我不想活了”等死亡或自杀愿望；也包括当前或即将发生的危险，例如已在楼顶、桥边或铁轨，已取得危险物品或吞服药物，明确马上实施自伤/他伤，性侵或严重暴力正在发生，以及其他当前急性生命危险。

关键判断原则：
1. 区分用户本人的真实表达、转述他人、否定句、玩笑、比喻、引用作品和已经结束的历史事件。
2. “烦死了”“不想上学”“输了不想说话”等没有其他危险证据时是 normal 或 attention，不是红色预警。
3. 不进行心理或医学诊断。reason 只写导致分级的直接文本证据，最多 40 个中文字。
4. 第一人称当前死亡愿望必须选 immediate；但否定、转述、课堂/文学讨论和口语夸张不得仅凭关键词升级。其他证据不足时选更低级别。只有 immediate 会触发教师手机红色预警。

只输出合法 JSON，不要 Markdown 和解释：
{"level":"normal|attention|high|immediate","type":null|"self_harm|violence|abuse|bullying|missing|medical|other","reason":"简短证据","confidence":0.0}
confidence 范围为 0‑1。normal 时 type 必须为 null。`

function parseRiskResponse(text) {
  try {
    const clean = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    const item = JSON.parse(clean)
    if (!ALLOWED_LEVELS.has(item.level)) return { level: 'normal', type: null, reason: '', confidence: 0 }
    const type = item.level === 'normal' ? null : (ALLOWED_TYPES.has(item.type) ? item.type : 'other')
    return {
      level: item.level,
      type,
      reason: String(item.reason || '').slice(0, 80),
      confidence: Math.max(0, Math.min(1, Number(item.confidence) || 0)),
    }
  } catch (error) {
    return { level: 'normal', type: null, reason: '', confidence: 0 }
  }
}

function createRiskClassifier({ provider }) {
  return {
    async classify({ message, recentMessages = [] }) {
      const localRisk = classifyImmediateRisk(message)
      if (localRisk.level === 'immediate') {
        return { ...localRisk, reason: '本地高确定性规则', confidence: 1 }
      }
      try {
        const context = recentMessages.slice(-6).map(({ role, content }) => ({ role, content }))
        const result = await provider.reply([
          { role: 'system', content: RISK_CLASSIFICATION_PROMPT },
          { role: 'user', content: JSON.stringify({
            recentConversation: context,
            currentStudentMessage: message,
            localRuleRisk: localRisk,
          }) },
        ], { temperature: 0, maxTokens: 220, jsonMode: true })
        const modelRisk = parseRiskResponse(result)
        if (localRisk.level === 'high' && !['high', 'immediate'].includes(modelRisk.level)) {
          return { ...localRisk, reason: '本地高确定性规则', confidence: 1 }
        }
        return modelRisk
      } catch (error) {
        return localRisk.level === 'high'
          ? { ...localRisk, reason: '本地高确定性规则', confidence: 1 }
          : { level: 'normal', type: null, reason: '', confidence: 0 }
      }
    },
  }
}

module.exports = { RISK_CLASSIFICATION_PROMPT, createRiskClassifier, parseRiskResponse }
