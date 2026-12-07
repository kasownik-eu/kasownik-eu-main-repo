// Links to the detail pages, shared by the content views (server) and the components (client): no Node imports here

export type CityParams = { country: string; voivodeship: string; city: string }
export type OperatorParams = { country: string; slug: string }

export const cityHref = (params: CityParams) =>
  ({ pathname: '/[country]/[voivodeship]/[city]', params }) as const

export const operatorHref = (params: OperatorParams) =>
  ({ pathname: '/[country]/operator/[slug]', params }) as const

// The unique key of a city: slugs repeat across voivodeships ("nowa-wies" exists in many of them)
export const cityId = ({ country, voivodeship, city }: CityParams) =>
  `${country}/${voivodeship}/${city}`
