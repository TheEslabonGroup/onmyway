// The sample shop. Everything a real owner would change lives in this file.
// The business, the town and its neighborhoods are invented for the demo.

export type ZoneId =
  | 'old-mill' | 'riverside' | 'juniper-park' | 'fairgrounds'
  | 'heron-flats' | 'quarry-hill' | 'lantern-row' | 'birchwood'
  | 'north-commons' | 'kettle-lake' | 'sawyer-heights' | 'orchard-gate'

export interface Zone {
  id: ZoneId
  name: string
  /** Map position in kilometres from the town's south west corner. */
  x: number
  y: number
}

export interface Service {
  id: string
  name: string
  blurb: string
  minutes: number
  priceCents: number
}

export const SHOP = {
  name: 'Lupine Mobile Grooming',
  short: 'Lupine',
  town: 'Cedar Hollow',
  owner: 'Rosa',
  van: 'the Lupine van',
  /** Where the van sleeps. Every day starts and ends here. */
  depot: 'lantern-row' as ZoneId,
  /** Off the price when a booking sits on the van's existing route. */
  onTheWayDiscountCents: 1500,
  /** A detour at or under this many minutes counts as on the way. */
  onTheWayMaxDetour: 7,
  /** Days shown to a customer, starting tomorrow. */
  horizonDays: 14,
  /** ISO weekdays the van works, 1 is Monday. */
  workdays: [1, 2, 3, 4, 5, 6],
} as const

/** Fixed start times. A slot holds a full groom plus the drive to the next one. */
export const SLOTS = ['8:30', '10:15', '12:30', '2:15', '4:00'] as const
export const SLOT_LABELS = ['8:30 AM', '10:15 AM', '12:30 PM', '2:15 PM', '4:00 PM'] as const

export const SERVICES: Service[] = [
  { id: 'full', name: 'Full groom', blurb: 'Bath, haircut, nails, ears', minutes: 90, priceCents: 9500 },
  { id: 'bath', name: 'Bath and tidy', blurb: 'Bath, brush out, nails, face trim', minutes: 60, priceCents: 7000 },
  { id: 'puppy', name: 'First puppy groom', blurb: 'A gentle first visit, under six months', minutes: 45, priceCents: 5500 },
]

// A small river town, about 12 km across. Coordinates are drawn to match the map.
export const ZONES: Zone[] = [
  { id: 'north-commons', name: 'North Commons', x: 5.2, y: 9.6 },
  { id: 'kettle-lake', name: 'Kettle Lake', x: 9.8, y: 9.0 },
  { id: 'sawyer-heights', name: 'Sawyer Heights', x: 1.6, y: 8.2 },
  { id: 'orchard-gate', name: 'Orchard Gate', x: 11.4, y: 6.4 },
  { id: 'birchwood', name: 'Birchwood', x: 7.6, y: 7.0 },
  { id: 'juniper-park', name: 'Juniper Park', x: 3.4, y: 6.0 },
  { id: 'lantern-row', name: 'Lantern Row', x: 6.0, y: 4.9 },
  { id: 'old-mill', name: 'Old Mill', x: 1.2, y: 3.6 },
  { id: 'riverside', name: 'Riverside', x: 4.0, y: 2.6 },
  { id: 'fairgrounds', name: 'Fairgrounds', x: 9.2, y: 3.8 },
  { id: 'heron-flats', name: 'Heron Flats', x: 7.0, y: 1.2 },
  { id: 'quarry-hill', name: 'Quarry Hill', x: 11.0, y: 1.6 },
]

export const ZONE_IDS = ZONES.map((z) => z.id)

export function zoneById(id: string): Zone | undefined {
  return ZONES.find((z) => z.id === id)
}

export function serviceById(id: string): Service | undefined {
  return SERVICES.find((s) => s.id === id)
}
