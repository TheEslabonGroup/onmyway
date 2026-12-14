// An in-browser stand in for the backend, used only by `npm run dev` without a backend URL.
// It mirrors the database rules that matter to the page: one booking per slot, none on a regular.
import type { Booking, Store } from './types.ts'
import { REGULARS } from '../config/regulars.ts'
import { stopsForDay } from '../lib/route.ts'

const KEY = 'onmyway.local.bookings'
const read = (): Booking[] => JSON.parse(localStorage.getItem(KEY) ?? '[]')
const write = (b: Booking[]) => localStorage.setItem(KEY, JSON.stringify(b))
let signedIn = false

export function localStore(): Store {
  return {
    mode: 'local',
    async loadPlan(fromDay, toDay) {
      const holds = read().filter((b) => b.status !== 'declined' && b.day >= fromDay && b.day <= toDay)
        .map(({ day, slot, zone }) => ({ day, slot, zone }))
      return { regulars: REGULARS, holds }
    },
    async requestBooking(r) {
      const all = read()
      const live = all.filter((b) => b.status !== 'declined')
      const taken = stopsForDay(r.day, REGULARS, live).some((s) => s.slot === r.slot)
      if (taken) return { ok: false, reason: 'taken' }
      all.push({ ...r, id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: 'requested' })
      write(all)
      return { ok: true }
    },
    async ownerState() { return signedIn ? 'owner' : 'signed-out' },
    async signIn() { signedIn = true; return { ok: true } },
    async signOut() { signedIn = false },
    async listBookings(fromDay, toDay) {
      return read().filter((b) => b.day >= fromDay && b.day <= toDay)
        .sort((a, b) => a.day.localeCompare(b.day) || a.slot - b.slot)
    },
    async setStatus(id, status) {
      const all = read()
      const b = all.find((x) => x.id === id)
      if (!b) return false
      b.status = status
      write(all)
      return true
    },
  }
}
