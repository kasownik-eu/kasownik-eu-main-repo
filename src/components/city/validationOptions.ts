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
