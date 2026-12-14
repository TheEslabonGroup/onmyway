// The deployed Amplify Gen 3 backend: Postgres behind the Data API, with row level security.
import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { Booking, BookingRequest, OwnerState, Plan, RequestResult, Store } from './types.ts'
import type { Hold, Regular } from '../lib/route.ts'
import type { ZoneId } from '../config/shop.ts'

interface BookingRow {
  id: string; created_at: string; day: string; slot: number; zone: ZoneId; service_id: string
  price_cents: number; on_the_way: boolean; detour_minutes: number; saved_minutes: number
  customer_name: string; contact: string; street: string; dog_name: string; notes: string
  status: Booking['status']
}

export function liveStore(url: string, key: string): Store {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const backend = createClient<any>(url, key)

  return {
    mode: 'live',

    async loadPlan(fromDay, toDay): Promise<Plan> {
      const [regs, taken] = await Promise.all([
        backend.from('regulars').select('weekday, slot, zone, every, anchor'),
        backend.rpc('taken_slots', { from_day: fromDay, to_day: toDay }),
      ])
      if (regs.error) throw new Error(regs.error.code ?? 'regulars')
      if (taken.error) throw new Error(taken.error.code ?? 'taken_slots')
      return { regulars: regs.data as Regular[], holds: taken.data as Hold[] }
    },

    async requestBooking(r: BookingRequest): Promise<RequestResult> {
      const { error } = await backend.from('bookings').insert({
        day: r.day, slot: r.slot, zone: r.zone, service_id: r.serviceId, price_cents: r.priceCents,
        on_the_way: r.onTheWay, detour_minutes: r.detourMinutes, saved_minutes: r.savedMinutes,
        customer_name: r.customerName, contact: r.contact, street: r.street, dog_name: r.dogName, notes: r.notes,
      })
      if (!error) return { ok: true }
      // A unique slot or a regular's slot answers 409 WRITE_CONFLICT; a failed check answers 400.
      if (error.code === 'WRITE_CONFLICT' || error.code === '23505') return { ok: false, reason: 'taken' }
      if (error.code === 'DB_UNAVAILABLE') return { ok: false, reason: 'offline' }
      return { ok: false, reason: 'invalid' }
    },

    async ownerState(): Promise<OwnerState> {
      const { data } = await backend.auth.getSession()
      const user = data?.session?.user
      if (!user) return 'signed-out'
      const own = await backend.from('shop_owners').select('user_id').eq('user_id', user.id)
      return own.data && own.data.length ? 'owner' : 'not-owner'
    },

    async signIn(email, password) {
      const { error } = await backend.auth.signIn.email({ email, password })
      if (!error) return { ok: true }
      const code = String(error.code ?? '')
      if (code.includes('INVALID')) return { ok: false, message: 'That email and password do not match.' }
      if (error.status === 429) return { ok: false, message: 'Too many tries. Wait a minute and try again.' }
      return { ok: false, message: 'Sign in is not answering right now. Try again shortly.' }
    },

    async signOut() {
      await backend.auth.signOut()
    },

    async listBookings(fromDay, toDay): Promise<Booking[]> {
      const { data, error } = await backend.from('bookings').select('*')
        .gte('day', fromDay).lte('day', toDay).order('day').order('slot')
      if (error) throw new Error(error.code ?? 'bookings')
      return (data as BookingRow[]).map((b) => ({
        id: b.id, createdAt: b.created_at, day: b.day, slot: b.slot, zone: b.zone, serviceId: b.service_id,
        priceCents: b.price_cents, onTheWay: b.on_the_way, detourMinutes: b.detour_minutes,
        savedMinutes: b.saved_minutes, customerName: b.customer_name, contact: b.contact, street: b.street,
        dogName: b.dog_name, notes: b.notes, status: b.status,
      }))
    },

    async setStatus(id, status) {
      const { data, error } = await backend.from('bookings').update({ status }).eq('id', id).select('id')
      return !error && !!data && data.length === 1
    },
  }
}
