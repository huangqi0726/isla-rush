// Clip a painted interval to one terrain row. Rows are at most 2.2 metres
// long, shorter than the blank between two marks, even across tile seams.
export function dash(from: number, to: number, period: number, paint: number) {
  const cycle = Math.floor(from / period) * period
  const start = from >= cycle + paint ? cycle + period : cycle
  const a = Math.max(from, start),
    b = Math.min(to, start + paint)
  return b - a > 0.00001 ? ([a, b] as const) : undefined
}

// Same 16 m setback and 96 m deck panel limit as ambience.bridgePanel.
export function expansionJoints(length: number) {
  const panels = Math.ceil((length - 32) / 96)
  return Array.from({ length: panels + 1 }, (_, i) => 16 + ((length - 32) * i) / panels)
}
