const CATEGORY_META = {
  interest: ['likes', '我喜欢的事情'],
  preference: ['likes', '我喜欢的事情'],
  goal: ['trying', '我正在努力'],
  concern: ['concerns', '最近有一点困扰'],
  event: ['progress', '我最近做得不错'],
  explicit: ['happy', '最近让我开心'],
  person: ['happy', '最近让我开心'],
  family: ['happy', '最近让我开心'],
}

function buildGrowthMap(memories = []) {
  const groups = [
    { key: 'likes', title: '我喜欢的事情', items: [] },
    { key: 'progress', title: '我最近做得不错', items: [] },
    { key: 'trying', title: '我正在努力', items: [] },
    { key: 'happy', title: '最近让我开心', items: [] },
    { key: 'concerns', title: '最近有一点困扰', items: [] },
  ]
  const byKey = new Map(groups.map((group) => [group.key, group]))
  for (const memory of memories) {
    const category = memory.growthCategory || CATEGORY_META[memory.type]?.[0] || 'progress'
    const target = byKey.get(category) || byKey.get('progress')
    target.items.push(memory)
  }
  return groups
}

module.exports = { buildGrowthMap }
