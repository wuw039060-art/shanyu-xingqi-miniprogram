function normalizeMemoryContent(value) {
  return String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

function isDuplicateMemory(existing, candidate) {
  if (!existing || !candidate || existing.type !== candidate.type) return false
  const left = normalizeMemoryContent(existing.content)
  const right = normalizeMemoryContent(candidate.content)
  if (!left || !right) return false
  return left === right
    || (Math.min(left.length, right.length) >= 4 && (left.includes(right) || right.includes(left)))
}

module.exports = { normalizeMemoryContent, isDuplicateMemory }
