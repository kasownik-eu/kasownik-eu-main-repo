// Stable keys stored in the JSON files; frontend labels come from messages/<locale>.json

export const locales = ['pl', 'en'] as const
export const defaultLocale = 'pl'

export const transportModes = ['tram', 'bus', 'metro', 'train', 'trolleybus', 'ferry'] as const

// Plaque behind the operator logo: white by default, dark when the logo is too light to read on white
export const logoBackgrounds = ['light', 'dark'] as const

export const ticketCategories = ['single', 'short', 'long', 'other'] as const

// What someone entitled to a concession pays (tickets.json `concessions`)
export const concessionFares = ['free', 'reduced'] as const

// What a luggage row is about (rules for carrying it); a closed list, so a row is always one of these kinds
export const luggageTypes = ['luggage', 'bike', 'pet', 'stroller', 'other'] as const

// The form a ticket comes in, which decides how the ride is started with it (tickets.json `media`): a paper ticket
// (validator), a ticket in the app (QR code / activation), a payment card or phone on the reader, the city card, or a
// ticket bought in the vehicle (from the driver or a machine on board) that is validated the moment it is bought
export const ticketMediaTypes = ['paper', 'app', 'paymentCard', 'cityCard', 'vehicle'] as const

// Shared dictionary of purchase channels and ticket pairs (data/dictionary/): the channel a ticket is bought through
export const channelKinds = [
  'machine',
  'machine-vehicle',
  'office',
  'partner-shop',
  'driver',
  'app-operator',
  'app-third-party',
  'contactless',
  'city-card',
] as const

// The ticket types of the dictionary's ticket pairs. `time-short` (day, 24h, weekend, 7-day) shares the keys of
// `time-single` with a `-timed` suffix; group tickets use the keys of `time-single`
export const ticketTypes = ['time-single', 'time-short', 'start-stop', 'period', 'package'] as const

// How a customer gets in to buy from an operator's app channel: the app only, a website only, or both
export const accessKinds = ['app', 'web', 'both'] as const

// Values that dictionary texts may use as `<name>` placeholders (each declared in the entry's `params`): taken from the
// operator's data in the grammatical case the sentence needs (`servicePoint` genitive, `cityCard` accusative, `infoUrl` and
// `webShopUrl` URLs), or (`accessPlace`: "in the app" / "in the app or on the website" / "on the website") composed by code
export const dictionaryParams = [
  'webShopUrl',
  'servicePoint',
  'infoUrl',
  'cityCard',
  'accessPlace',
] as const

// Decides the icon shown next to a purchase method; labels live in the method itself
export const purchaseMethodTypes = [
  'machine',
  'app',
  'office',
  'contactless',
  'metrokarta',
  'driver',
  'sms',
  'other',
] as const

// How a ride is started with a ticket: paper ticket in the validator (kasownik), scanning the QR code in the vehicle (app),
// tapping a card on the reader (payment card, Metrokarta), or nothing to do. A short hint of the method, used when the
// method has no `validate` steps of its own
export const validationKinds = ['punch', 'qr', 'tap', 'none'] as const

// A step of a purchase method: buying the ticket, or starting the ride with it (validator, QR code, card tap). Both are
// one flow on the page: a method with a `validate` step shows "requires validation"
export const stepKinds = ['buy', 'validate'] as const

// The data files whose facts evidence.json can back with a quote from an official page
export const evidenceFiles = ['operator', 'cities', 'tickets', 'purchase', 'zones'] as const

export const operatorRelations = ['neighbourCity', 'sharedArea', 'regional', 'private'] as const

export const ticketValidities = ['valid', 'partial', 'invalid'] as const

export type TransportMode = (typeof transportModes)[number]
export type LogoBackground = (typeof logoBackgrounds)[number]
export type ValidationKind = (typeof validationKinds)[number]
export type TicketMediaType = (typeof ticketMediaTypes)[number]
export type ChannelKind = (typeof channelKinds)[number]
export type TicketType = (typeof ticketTypes)[number]
export type DictionaryParam = (typeof dictionaryParams)[number]
export type PurchaseMethodType = (typeof purchaseMethodTypes)[number]
