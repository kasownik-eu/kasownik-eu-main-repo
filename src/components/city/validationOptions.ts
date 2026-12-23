import type { TicketMediaView, TicketView } from '@/content'
import type { TicketMediaType } from '@/content/enums'

import type { ValidationOption } from './TicketValidation'

const photoOf = (entry: TicketMediaView | undefined) =>
  entry?.photo
    ? {
        src: entry.photo.image.url,
        alt: entry.photo.alt || entry.photo.image.alt || entry.photo.caption,
        caption: entry.photo.caption,
      }
    : null

// The ticket's forms in its own order, with how each is validated. Dictionary pairs give the action and steps of a form;
// its own name and photo come from the operator's `media` entry. Without pairs the `media` entry gives everything
export const validationOptions = (
  ticket: TicketView,
  media: TicketMediaView[],
  nameOf: (type: TicketMediaType) => string,
): ValidationOption[] => [
  ...ticket.validation.map((pair) => {
    const entry = media.find((item) => item.type === pair.type)
    return {
      type: pair.type,
      onBoard: pair.onBoard,
      label: entry?.name || nameOf(pair.type),
      action: pair.action,
      when: pair.when,
      steps: pair.steps,
      photo: photoOf(entry),
    }
  }),
  ...(ticket.media ?? []).flatMap((type) => {
    const entry = media.find((item) => item.type === type)
    return entry?.action
      ? [
          {
            type,
            label: entry.name || nameOf(type),
            action: entry.action,
            when: entry.when ?? null,
            steps: entry.steps ?? [],
            photo: photoOf(entry),
          },
        ]
      : []
  }),
]

// One line per form for the summary at the top. The same form can be validated in different ways (a card tapped once for
// a 30-minute ticket, on entry and exit for a single ride): then `action` is null, because naming one of them would be
// wrong for the holders of the other ticket.
// - Without "when": it is the first thing an exception changes (in the Warsaw metro it is before boarding), and the note
//   that says so is next to the full steps
// - A ticket bought on board: its action says how to buy one, so `onBoard` tells the holder what is left to do
type ValidationForm = { label: string; action: string | null; onBoard: ValidationOption['onBoard'] }

export const validationSummary = (options: ValidationOption[]) => {
  const forms = new Map<TicketMediaType, ValidationForm>()
  for (const { type, label, action, onBoard = null } of options) {
    if (type === 'vehicle' && !onBoard) continue
    const seen = forms.get(type)
    if (!seen) forms.set(type, { label, action, onBoard })
    else if (seen.action !== action) Object.assign(seen, { action: null, onBoard: null })
  }
  return [...forms.values()]
}
