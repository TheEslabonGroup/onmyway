import type { Hold, Regular } from '../lib/route.ts'
import type { ZoneId } from '../config/shop.ts'

export interface Plan {
  regulars: Regular[]
  holds: Hold[]
}

export interface BookingRequest {
  day: string
  slot: number
  zone: ZoneId
  serviceId: string
  priceCents: number
  onTheWay: boolean
  detourMinutes: number
  savedMinutes: number
  customerName: string
  contact: string
  street: string
  dogName: string
  notes: string
}

export interface Booking extends BookingRequest {
  id: string
  createdAt: string
  status: 'requested' | 'confirmed' | 'declined'
}

export type RequestResult =
  | { ok: true }
  | { ok: false; reason: 'taken' | 'invalid' | 'offline' }

export type OwnerState = 'signed-out' | 'not-owner' | 'owner'

export interface Store {
  /** 'live' talks to the deployed backend; 'local' is the in-browser store used while developing. */
  mode: 'live' | 'local'
  loadPlan(fromDay: string, toDay: string): Promise<Plan>
  requestBooking(req: BookingRequest): Promise<RequestResult>
  ownerState(): Promise<OwnerState>
  signIn(email: string, password: string): Promise<{ ok: boolean; message?: string }>
  signOut(): Promise<void>
  listBookings(fromDay: string, toDay: string): Promise<Booking[]>
  setStatus(id: string, status: Booking['status']): Promise<boolean>
}
