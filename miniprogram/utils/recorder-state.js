function startRecording(state, startedAt, startY) {
  return {
    ...state,
    recording: true,
    cancelled: false,
    startedAt,
    startY,
    outcome: null,
  }
}

function updateCancelGesture(state, currentY) {
  return {
    ...state,
    cancelled: state.startY - currentY >= 60,
  }
}

function finishRecording(state, endedAt) {
  const durationMs = Math.max(0, endedAt - state.startedAt)
  let outcome = 'ready'
  if (state.cancelled) outcome = 'cancelled'
  else if (durationMs < 800) outcome = 'too_short'

  return {
    ...state,
    recording: false,
    durationMs,
    outcome,
  }
}

function applyTranscription(state, text) {
  return {
    ...state,
    inputMode: 'text',
    draft: typeof text === 'string' ? text.trim() : '',
    draftType: 'voice_text',
    transcribing: false,
    shouldSend: false,
  }
}

module.exports = {
  startRecording,
  updateCancelGesture,
  finishRecording,
  applyTranscription,
}
