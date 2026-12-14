export const SCORE_REASON_PRESETS = [
  'Próbny egzamin 8-klasisty',
  'Próbna matura',
] as const

export const SCORE_REASON_CUSTOM = 'custom'

export type ScoreReasonPreset = (typeof SCORE_REASON_PRESETS)[number]

export function resolveScoreReasonSelection(description: string): {
  reasonKey: string
  customReason: string
} {
  const trimmed = description.trim()
  if ((SCORE_REASON_PRESETS as readonly string[]).includes(trimmed)) {
    return { reasonKey: trimmed, customReason: '' }
  }
  return { reasonKey: SCORE_REASON_CUSTOM, customReason: trimmed }
}
