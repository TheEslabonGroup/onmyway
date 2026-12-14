import type { Regular } from '../lib/route.ts'

// The sample shop's standing appointments. A mobile groomer's week is mostly
// regulars, and they cluster: the van already has a reason to be in a
// neighborhood on a given day. Mirrored row for row in migrations/ (a test
// keeps the two in step). Weeks are anchored on Monday 2026-12-14.
export const REGULARS: Regular[] = [
  { weekday: 1, slot: 0, zone: 'old-mill', every: 1, anchor: '2026-12-14' },
  { weekday: 1, slot: 2, zone: 'riverside', every: 2, anchor: '2026-12-14' },
  { weekday: 1, slot: 3, zone: 'juniper-park', every: 1, anchor: '2026-12-14' },
  { weekday: 2, slot: 1, zone: 'kettle-lake', every: 1, anchor: '2026-12-15' },
  { weekday: 2, slot: 3, zone: 'orchard-gate', every: 2, anchor: '2026-12-15' },
  { weekday: 3, slot: 0, zone: 'heron-flats', every: 1, anchor: '2026-12-16' },
  { weekday: 3, slot: 2, zone: 'quarry-hill', every: 1, anchor: '2026-12-16' },
  { weekday: 3, slot: 4, zone: 'fairgrounds', every: 2, anchor: '2026-12-23' },
  { weekday: 4, slot: 1, zone: 'sawyer-heights', every: 1, anchor: '2026-12-17' },
  { weekday: 4, slot: 3, zone: 'north-commons', every: 2, anchor: '2026-12-17' },
  { weekday: 5, slot: 0, zone: 'birchwood', every: 1, anchor: '2026-12-18' },
  { weekday: 5, slot: 2, zone: 'fairgrounds', every: 1, anchor: '2026-12-18' },
  { weekday: 5, slot: 4, zone: 'orchard-gate', every: 2, anchor: '2026-12-25' },
  { weekday: 6, slot: 1, zone: 'riverside', every: 1, anchor: '2026-12-19' },
  { weekday: 6, slot: 2, zone: 'heron-flats', every: 2, anchor: '2026-12-19' },
]
