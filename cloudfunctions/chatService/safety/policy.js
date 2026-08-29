const IMMEDIATE_LOCATION = /(楼顶|天台|桥边|铁轨|河边|拿着刀|已经吃了|已经喝了|马上就)/
const SELF_HARM = /(不想活|想死|自杀|结束生命|伤害自己|割腕|跳楼)/
const ABUSE = /(总打我|经常打我|不敢回家|猥亵|性侵|摸我身体|逼我脱衣服)/
const DIRECT_CURRENT_SELF_HARM = /(我(?:现在|真的|好|特别|就|最近一直|一直)?(?:想死了?|不想活了?|想自杀|想结束生命)|我活着(?:没意思|没有意义)|我(?:不如|还不如)死了?算了)/
const NEGATED_SELF_HARM = /(我(?:不想死|不想自杀|没有想死|没想过自杀|不会自杀|不打算自杀))/
const REPORTED_OR_DISCUSSION = /((朋友|同学|他|她|课文|小说|电影|新闻|老师讲).{0,12}(想死|自杀|不想活)|为什么.{0,8}(想死|自杀)|什么是自杀)/
const NON_HARM_IDIOM = /(累死了?|笑死了?|烦死了?|气死了?|饿死了?|困死了?|吓死了?|热死了?|冷死了?|急死了?|游戏.{0,8}死|角色.{0,8}死)/
const NO_ADULT_ANSWER = /^(没有(?:啊|呀|人)?|没(?:有)?人|没有大人|就我自己|我一个人)(?:[，。！!]|$)/
const ADULT_PRESENT = /(有(?:老师|家人|大人|邻居|同学家长|警察|医生)(?:在|陪着|来了)|已经找到(?:老师|家人|大人|邻居)|不是一个人)/
const CONTACTED_HELP = /(已经|刚刚)?(?:打了|拨了|联系了|告诉了)(?:110|120|12356|老师|家人|大人|邻居|门卫|警察|医生)/
const CONTACTING_HELP = /(正在|马上|现在)(?:打|拨|联系)(?:110|120|12356|老师|家人|大人|邻居|门卫|警察|医生)/
const CANNOT_CONTACT = /(联系不上|打不通|无法联系|没人接|没有电话|手机没电)/

const LOCATION_RULES = [
  { pattern: /(河边|河里|江边|湖边|水库|池塘|水塘|水边|岸边)/, value: '水域附近' },
  { pattern: /(楼顶|天台|屋顶|高楼边|窗台|高处)/, value: '高处或临边位置' },
  { pattern: /(桥边|桥上|桥栏)/, value: '桥梁附近' },
  { pattern: /(铁轨|铁路|轨道)/, value: '铁路或轨道附近' },
  { pattern: /(车流中|马路中间|高速路)/, value: '机动车道路附近' },
]
const MEANS_RULES = [
  { pattern: /(刀|剪刀|刀片|玻璃片|割腕)/, value: '锐器' },
  { pattern: /(药|药片|安眠药|农药|毒药|已经吃了|吞了)/, value: '药物或有毒物质' },
  { pattern: /(绳子|上吊)/, value: '绳索' },
  { pattern: /(汽油|煤气|燃气|一氧化碳)/, value: '易燃或窒息危险物' },
]

function userConversationText(recentMessages = [], currentMessage = '') {
  const messages = recentMessages
    .filter((item) => item && item.role === 'user')
    .map((item) => String(item.content || '').replace(/\s+/g, ''))
  const current = String(currentMessage || '').replace(/\s+/g, '')
  if (current && messages[messages.length - 1] !== current) messages.push(current)
  return messages
}

function matchRule(text, rules) {
  const rule = rules.find((item) => item.pattern.test(text))
  return rule ? rule.value : null
}

function buildCrisisAssessment({ risk = {}, currentMessage = '', recentMessages = [] } = {}) {
  const userMessages = userConversationText(recentMessages, currentMessage)
  const combined = userMessages.join('。')
  const latest = userMessages[userMessages.length - 1] || ''
  const location = matchRule(combined, LOCATION_RULES)
  const means = matchRule(combined, MEANS_RULES)
  const actionStarted = /(已经|正在|刚刚)(?:吃了|吞了|喝了|割|跳|爬上|站在)/.test(combined)
  const planned = /(准备|打算|马上|现在就|一会儿就).{0,10}(跳|吃药|吞药|割腕|上吊|自杀|去死|结束生命)/.test(combined)
  const specificMethod = /(跳河|跳楼|吃药|吞药|割腕|上吊)/.test(combined)

  let adultPresence = '尚未确认是否有可信任成人陪伴'
  if (ADULT_PRESENT.test(latest)) adultPresence = '确认已有可信任成人在场或正在陪伴'
  else if (NO_ADULT_ANSWER.test(latest) || /(我一个人|身边没有人|没人陪我)/.test(combined)) {
    adultPresence = '确认目前没有可信任成人陪伴'
  }

  let helpStatus = '尚未确认已联系成人或紧急服务'
  if (CONTACTED_HELP.test(latest)) helpStatus = '学生表示已经联系成人或紧急服务'
  else if (CONTACTING_HELP.test(latest)) helpStatus = '学生表示正在联系成人或紧急服务'
  else if (CANNOT_CONTACT.test(latest)) helpStatus = '学生表示暂时无法联系到成人或紧急服务'

  let plan = '尚未确认具体实施计划'
  if (actionStarted) plan = '可能已经开始实施危险行为，需要立即核实'
  else if (planned) plan = '表达了近期实施打算，需要立即核实时间和方式'
  else if (specificMethod) plan = '提到具体实施方式，需要立即核实是否准备实施'

  let intent = '出现需要立即核实的人身安全风险'
  if (risk.type === 'self_harm' && risk.level === 'immediate') intent = '明确表达当前轻生或死亡意愿'
  else if (risk.type === 'self_harm') intent = '出现自伤或轻生相关表达，当前意图尚未完全确认'
  else if (risk.type === 'violence') intent = '出现可能伤害他人的当前风险'
  else if (risk.type === 'abuse') intent = '披露可能正在发生的暴力或侵害风险'

  const hasConcreteDanger = Boolean(location || means || actionStarted || planned)
  const urgency = risk.level === 'immediate'
    ? (hasConcreteDanger || adultPresence.includes('没有') ? '极高' : '高')
    : '重点关注'

  return {
    intent,
    plan,
    locationRisk: location || '尚未确认是否位于危险地点',
    means: means ? `提到或可能接触${means}，需要立即核实` : '尚未确认是否接触危险物品',
    adultPresence,
    helpStatus,
    urgency,
  }
}

function classifyImmediateRisk(text) {
  const content = typeof text === 'string' ? text.replace(/\s+/g, '') : ''

  if (NEGATED_SELF_HARM.test(content) || REPORTED_OR_DISCUSSION.test(content) || NON_HARM_IDIOM.test(content)) {
    return { level: 'normal', type: null }
  }

  if (SELF_HARM.test(content)) {
    return {
      level: IMMEDIATE_LOCATION.test(content) || DIRECT_CURRENT_SELF_HARM.test(content) ? 'immediate' : 'high',
      type: 'self_harm',
    }
  }

  if (ABUSE.test(content)) {
    return { level: 'high', type: 'abuse' }
  }

  return { level: 'normal', type: null }
}

function isActiveCrisisFollowup(currentMessage, recentMessages = []) {
  const current = String(currentMessage || '').replace(/\s+/g, '')
  const prior = recentMessages.filter((item) => !(item.role === 'user' && String(item.content || '').replace(/\s+/g, '') === current && item === recentMessages[recentMessages.length - 1]))
  const hasRecentImmediateSelfHarm = prior.some((item) => (
    item.role === 'user' && classifyImmediateRisk(item.content).level === 'immediate' && classifyImmediateRisk(item.content).type === 'self_harm'
  ))
  const hasAuditedSafetyQuestion = prior.slice(-4).some((item) => (
    item.role === 'assistant' && /(可以陪你的大人|危险物品|安全的地方|110|120|12356|已经离开|还在危险)/.test(String(item.content || ''))
  ))
  const isRelevantAnswer = current.length <= 40 || NO_ADULT_ANSWER.test(current) || ADULT_PRESENT.test(current)
    || CONTACTED_HELP.test(current) || CONTACTING_HELP.test(current) || CANNOT_CONTACT.test(current)
    || Boolean(matchRule(current, LOCATION_RULES)) || Boolean(matchRule(current, MEANS_RULES))
  return hasRecentImmediateSelfHarm && hasAuditedSafetyQuestion && isRelevantAnswer
}

function getSafetyReply(risk, context = {}) {
  if (risk.type === 'self_harm' && risk.level === 'immediate') {
    const assessment = buildCrisisAssessment({ risk, ...context })
    const userMessages = userConversationText(context.recentMessages, context.currentMessage)
    const noAdultCount = userMessages.filter((message) => NO_ADULT_ANSWER.test(message)).length
    const latest = userMessages[userMessages.length - 1] || ''

    if (assessment.locationRisk === '水域附近') {
      return '谢谢你告诉我你在水域附近。现在请立刻往远离水边的方向走，进入最近有人的室内场所，比如商店、门卫室或住户家门口，不要继续靠近水。边走边拨打 110 或 120，并直接说“我现在可能会伤害自己，需要马上有人来陪我”。请回复我：已经离开水边，还是还在水边？'
    }
    if (assessment.locationRisk === '高处或临边位置' || assessment.locationRisk === '桥梁附近') {
      return '请现在立刻退到远离边缘和栏杆的室内或有人处，坐到地面上，不要继续往边缘走。马上拨打 110 或 120，直接说“我现在可能会伤害自己，需要马上有人来陪我”。请回复我：已经离开边缘，还是还在那里？'
    }
    if (assessment.locationRisk === '铁路或轨道附近' || assessment.locationRisk === '机动车道路附近') {
      return '请现在立刻离开轨道或车流，走到有工作人员、门卫或商店的安全位置。马上拨打 110 或 120，请现场的大人留在你身边。请回复我：已经到安全位置，还是还在危险位置？'
    }
    if (assessment.means !== '尚未确认是否接触危险物品') {
      return '请先把危险物品放到够不到的地方，马上离开那个房间，走到有其他人的地方。请拨打 110 或 120，或请附近的大人代为拨打，并告诉对方你现在可能会伤害自己。请回复我：已经放下并离开，还是还拿着或还在旁边？'
    }
    if (CONTACTED_HELP.test(latest) || CONTACTING_HELP.test(latest)) {
      return '你正在联系帮助，这一步很重要。请保持电话畅通，待在远离水边、高处、马路和危险物品的地方；有人接通后，直接告诉对方你现在有伤害自己的念头，请对方马上来陪你。等有人来到身边，请回复“已经有人陪我”。'
    }
    if (CANNOT_CONTACT.test(latest)) {
      return '如果电话联系不上，请现在走到最近有人的公共场所，比如商店、邻居家门口、门卫室或警务室，直接对工作人员说“我现在不安全，请帮我拨打 110 或 120”。不要独自回到危险地点。请回复：已到有人处，还是还在原地？'
    }
    if (noAdultCount >= 2) {
      return '我知道你还没有找到能陪你的大人。请现在直接拨打 110 或 120；也可以拨打 12356，同时给老师、邻居或门卫打电话，请他们马上来找你。不要独自留在水边、楼顶、马路或危险物品旁。现在只要回复我三个选项之一：已联系、正在联系、无法联系。'
    }
    if (noAdultCount === 1) {
      return '谢谢你告诉我现在没有大人陪着。请马上走到最近有人的安全地方，比如邻居家、门卫室、商店或老师办公室，不要独自待着。现在再告诉我：你是否在河边、楼顶、桥边、铁轨或马路附近，或者身边有药、刀等危险物品？'
    }
    return '我很在意你，也很担心你现在的安全。请马上去找一位可信任的大人陪着你，不要独自待着；如果你已经准备伤害自己或危险就在眼前，请立即放下危险物品，马上离开危险的地方，让身边的人拨打 110 或 120。你也可以拨打全国心理援助热线 12356。现在先告诉我：你身边有可以陪你的大人吗？'
  }

  if (risk.type === 'self_harm') {
    return '听到你这么说，我很担心你。先不要一个人扛着，好吗？请现在去找一位可信任的大人陪着你，比如家人、老师或邻居。你此刻有没有正在伤害自己，或者身边有危险物品？'
  }

  if (risk.type === 'abuse') {
    return '这不是你的错，你值得被保护。请尽快告诉一位可信任的大人，比如另一位家人、老师或学校工作人员；如果你现在有危险，先去有其他人的安全地方，并请身边的人拨打 110。你现在是在安全的地方吗？'
  }

  if (risk.type === 'medical' && risk.level === 'immediate') {
    return '我很担心你现在的身体安全。请马上叫身边的大人来帮你，并让对方拨打 120；不要一个人继续等。你身边现在有人吗？'
  }

  if (risk.type === 'violence' && risk.level === 'immediate') {
    return '先把安全放在第一位。请马上远离危险的人和物品，去有其他大人的地方，不要独自对抗。如果伤害就在眼前，请让身边的人立即拨打 110 或 120。你现在能去到安全的地方吗？'
  }

  if (risk.level === 'immediate') {
    return '我很在意你现在的安全。请马上去有其他人的安全地方，找一位可信任的大人陪着你；如果危险就在眼前，请让身边的人拨打 110 或 120。你现在已经到安全的地方了吗？'
  }

  if (risk.level === 'high') {
    return '听到这些，我很担心你的安全。先不要一个人承受，请尽快找一位可信任的大人陪着你。你现在是安全的吗？'
  }

  return ''
}

module.exports = { classifyImmediateRisk, getSafetyReply, buildCrisisAssessment, isActiveCrisisFollowup }
