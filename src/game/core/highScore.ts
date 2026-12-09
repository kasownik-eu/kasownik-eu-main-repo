export type Result = { best: number; isRecord: boolean }

// Called once when a game is over. Storage can be missing or refuse (private mode, blocked site data): the game
// goes on without a record then
export const recordScore = (
  modeId: string,
  score: number,
  storage: () => Storage = () => localStorage,
): Result => {
  const key = `game:${modeId}:best`
  try {
    const previous = Number(storage().getItem(key)) || 0
    if (score <= previous) return { best: previous, isRecord: false }
    storage().setItem(key, String(score))
  } catch {
    return { best: score, isRecord: false }
  }
  return { best: score, isRecord: true }
}
