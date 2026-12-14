import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  driveMinutes, regularFalls, stopsForDay, routeMinutes, scoreSlot, dayOptions,
  workdaysFrom, priceFor, isoWeekday, type Regular,
} from '../src/lib/route.ts'
import { SHOP, ZONES } from '../src/config/shop.ts'

test('drive time is symmetric, positive and small inside one neighborhood', () => {
  for (const a of ZONES) for (const b of ZONES) {
    assert.equal(driveMinutes(a.id, b.id), driveMinutes(b.id, a.id))
    assert.ok(driveMinutes(a.id, b.id) >= 3)
  }
  assert.equal(driveMinutes('riverside', 'riverside'), 3)
  assert.ok(driveMinutes('old-mill', 'orchard-gate') > 25, 'across town is a real drive')
})

test('a fortnightly regular falls every other week only', () => {
  const r: Regular = { weekday: 2, slot: 0, zone: 'riverside', every: 2, anchor: '2027-01-05' }
  assert.equal(isoWeekday('2027-01-05'), 2)
  assert.equal(regularFalls(r, '2027-01-05'), true)
  assert.equal(regularFalls(r, '2027-01-12'), false)
  assert.equal(regularFalls(r, '2027-01-19'), true)
  assert.equal(regularFalls(r, '2026-12-22'), true, 'works before the anchor too')
  assert.equal(regularFalls(r, '2027-01-06'), false, 'wrong weekday')
})

test('a taken slot is never offered', () => {
  const stops = stopsForDay('2027-01-05', [], [{ day: '2027-01-05', slot: 2, zone: 'birchwood' }])
  assert.equal(scoreSlot(2, 'riverside', stops).open, false)
})

test('the slot beside a neighbor is on the way, across town is not', () => {
  const holds = [{ day: '2027-01-05', slot: 1, zone: 'old-mill' as const }]
  const near = dayOptions('2027-01-05', 'old-mill', [], holds)[2]
  const far = dayOptions('2027-01-05', 'quarry-hill', [], holds)[2]
  assert.equal(near.onTheWay, true)
  assert.ok(near.saved > 0)
  assert.equal(far.onTheWay, false)
  assert.ok(far.detour > near.detour)
})

test('an empty day is never called on the way', () => {
  const opts = dayOptions('2027-01-05', SHOP.depot, [], [])
  assert.ok(opts.every((o) => o.open && !o.onTheWay))
})

test('route minutes count the trip out and home', () => {
  const stops = stopsForDay('2027-01-05', [], [{ day: '2027-01-05', slot: 0, zone: 'riverside' }])
  assert.equal(routeMinutes(stops), 2 * driveMinutes(SHOP.depot, 'riverside'))
  assert.equal(routeMinutes([]), 0)
})

test('workdays skip Sundays and start tomorrow', () => {
  const days = workdaysFrom('2027-01-02', 6) // a Saturday
  assert.equal(days[0], '2027-01-04')
  assert.ok(days.every((d) => isoWeekday(d) !== 7))
  assert.equal(days.length, 6)
})

test('only an on the way booking is discounted', () => {
  assert.equal(priceFor(9500, { onTheWay: true }), 9500 - SHOP.onTheWayDiscountCents)
  assert.equal(priceFor(9500, { onTheWay: false }), 9500)
})

test('the migration seeds exactly the regulars the app plans with', async () => {
  const { readFileSync, readdirSync } = await import('node:fs')
  const { REGULARS } = await import('../src/config/regulars.ts')
  const dir = new URL('../migrations/', import.meta.url)
  const sql = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n')
  const rows = [...sql.matchAll(/\((\d), (\d), '([a-z-]+)', (\d), '(\d{4}-\d\d-\d\d)'\)/g)]
    .map(([, w, s, z, e, a]) => `${w} ${s} ${z} ${e} ${a}`)
  const app = REGULARS.map((r) => `${r.weekday} ${r.slot} ${r.zone} ${r.every} ${r.anchor}`)
  assert.deepEqual(rows, app)
  for (const z of ZONES) assert.ok(sql.includes(`'${z.id}'`), `zone ${z.id} is allowed by the database`)
})

test('a booked stop beside a regular counts as driving saved, a lone one saves nothing', async () => {
  const { savedByBookings } = await import('../src/lib/route.ts')
  const day = '2027-01-05'
  const regs: Regular[] = [{ weekday: 2, slot: 0, zone: 'old-mill', every: 1, anchor: day }]
  const paired = stopsForDay(day, regs, [{ day, slot: 1, zone: 'old-mill' }])
  assert.ok(savedByBookings(paired) > 20)
  const alone = stopsForDay(day, [], [{ day, slot: 1, zone: 'old-mill' }])
  assert.equal(savedByBookings(alone), 0, 'a trip of its own saves no driving')
  assert.equal(savedByBookings(stopsForDay(day, regs, [])), 0, 'regulars are not counted as savings')
})
