const KEY = 'game:muted'

// Sound is on until the player turns it off. Storage can be missing or refuse (private mode): then the choice lasts
// for the visit only
export const loadMuted = (storage: () => Storage = () => localStorage): boolean => {
  try {
    return storage().getItem(KEY) === '1'
  } catch {
    return false
  }
}

export const saveMuted = (muted: boolean, storage: () => Storage = () => localStorage): void => {
  try {
    if (muted) storage().setItem(KEY, '1')
    else storage().removeItem(KEY)
  } catch {
    // ignored: see above
  }
}
