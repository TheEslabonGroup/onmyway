// Route math. Pure functions, no network, no DOM, so `node --test` runs them as is.
import { SHOP, SLOTS, ZONES, type ZoneId } from '../config/shop.ts'

/** A standing appointment: same dog, same day, every week or every other week. */
export interface Regular {
  weekday: number // ISO, 1 is Monday
  slot: number
  zone: ZoneId
  every: number // 1 weekly, 2 fortnightly
  anchor: string // a YYYY-MM-DD on which it falls
}

/** A slot someone booked. Carries no personal detail: this is what the public sees. */
export interface Hold {
  day: string
  slot: number
  zone: ZoneId
}

export interface Stop {
  slot: number
  zone: ZoneId
  kind: 'regular' | 'booked'
}

export interface SlotOption {
  slot: number
  open: boolean
  /** Extra minutes of driving this booking adds to the van's day. */
  detour: number
  /** Minutes saved against driving out to you as a trip of its own. */
  saved: number
  onTheWay: boolean
  /** Where the van is just before you, if anywhere. */
  after?: ZoneId
}

const byId = new Map(ZONES.map((z) => [z.id, z]))

/** Road minutes between two neighborhoods: straight line, a road factor, and parking. */
export function driveMinutes(a: ZoneId, b: ZoneId): number {
  if (a === b) return 3
  const za = byId.get(a)
  const zb = byId.get(b)
  if (!za || !zb) throw new Error(`Unknown zone ${!za ? a : b}`)
  const km = Math.hypot(za.x - zb.x, za.y - zb.y) * 1.3
  return Math.round(4 + km * 2.2)
}

// Dates are plain calendar days (YYYY-MM-DD) in the shop's own town; no time zones.
export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function formatDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day)
  d.setUTCDate(d.getUTCDate() + n)
  return formatDay(d)
}

export function isoWeekday(day: string): number {
  const w = parseDay(day).getUTCDay()
  return w === 0 ? 7 : w
}

export function regularFalls(r: Regular, day: string): boolean {
  if (isoWeekday(day) !== r.weekday) return false
  const weeks = Math.round((parseDay(day).getTime() - parseDay(r.anchor).getTime()) / (7 * 864e5))
  return ((weeks % r.every) + r.every) % r.every === 0
}

export function stopsForDay(day: string, regulars: Regular[], holds: Hold[]): Stop[] {
  const stops: Stop[] = []
  for (const r of regulars) if (regularFalls(r, day)) stops.push({ slot: r.slot, zone: r.zone, kind: 'regular' })
  for (const h of holds) if (h.day === day) stops.push({ slot: h.slot, zone: h.zone, kind: 'booked' })
  return stops.sort((a, b) => a.slot - b.slot)
}

/** Total driving for a day: depot, every stop in order, home again. */
export function routeMinutes(stops: Stop[]): number {
  let total = 0
  let at: ZoneId = SHOP.depot
  for (const s of stops) {
    total += driveMinutes(at, s.zone)
    at = s.zone
  }
  if (stops.length) total += driveMinutes(at, SHOP.depot)
  return total
}

export function scoreSlot(slot: number, zone: ZoneId, stops: Stop[]): SlotOption {
  if (stops.some((s) => s.slot === slot)) return { slot, open: false, detour: 0, saved: 0, onTheWay: false }
  const before = [...stops].reverse().find((s) => s.slot < slot)
  const after = stops.find((s) => s.slot > slot)
  const prev = before?.zone ?? SHOP.depot
  const next = after?.zone ?? SHOP.depot
  // On an empty day the van never leaves the depot, so there is no direct leg to subtract.
  const direct = before || after ? driveMinutes(prev, next) : 0
  const detour = driveMinutes(prev, zone) + driveMinutes(zone, next) - direct
  const alone = 2 * driveMinutes(SHOP.depot, zone)
  const onTheWay = stops.length > 0 && detour <= SHOP.onTheWayMaxDetour
  return { slot, open: true, detour, saved: Math.max(0, alone - detour), onTheWay, after: before?.zone }
}

export function dayOptions(day: string, zone: ZoneId, regulars: Regular[], holds: Hold[]): SlotOption[] {
  const stops = stopsForDay(day, regulars, holds)
  return SLOTS.map((_, i) => scoreSlot(i, zone, stops))
}

export function workdaysFrom(today: string, count: number): string[] {
  const days: string[] = []
  for (let i = 1; days.length < count && i < count * 2; i++) {
    const d = addDays(today, i)
    if ((SHOP.workdays as readonly number[]).includes(isoWeekday(d))) days.push(d)
  }
  return days
}

export function priceFor(baseCents: number, option: Pick<SlotOption, 'onTheWay'>): number {
  return option.onTheWay ? baseCents - SHOP.onTheWayDiscountCents : baseCents
}

/** Driving the booked stops saved: each one's own round trip, less what it actually added to the route. */
export function savedByBookings(stops: Stop[]): number {
  return stops.reduce((sum, s) => {
    if (s.kind !== 'booked') return sum
    const others = stops.filter((o) => o !== s)
    return sum + scoreSlot(s.slot, s.zone, others).saved
  }, 0)
}
