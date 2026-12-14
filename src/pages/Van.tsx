import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { SHOP, SLOT_LABELS, serviceById, zoneById } from '../config/shop.ts'
import { driveMinutes, routeMinutes, savedByBookings, stopsForDay, workdaysFrom, addDays } from '../lib/route.ts'
import { dayLabel, dateNum, minutes, money, today, weekdayShort } from '../lib/format.ts'
import { store } from '../data/store.ts'
import type { Booking, OwnerState, Plan } from '../data/types.ts'
import { CityMap } from '../components/CityMap.tsx'
import { FitText } from '../components/FitText.tsx'

export function Van() {
  const start = useMemo(() => addDays(today(), -1), [])
  const days = useMemo(() => workdaysFrom(start, 12), [start])
  const [day, setDay] = useState(days[0])
  const [plan, setPlan] = useState<Plan>()
  const [failed, setFailed] = useState(false)
  const [owner, setOwner] = useState<OwnerState>('signed-out')
  const [bookings, setBookings] = useState<Booking[]>([])

  const load = useCallback(async () => {
    if (!store) { queueMicrotask(() => setFailed(true)); return }
    try {
      setPlan(await store.loadPlan(days[0], days[days.length - 1]))
      const state = await store.ownerState()
      setOwner(state)
      if (state === 'owner') setBookings(await store.listBookings(days[0], days[days.length - 1]))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [days])

  // Loading the van's calendar is the external system this page keeps in step with.
  // oxlint-disable-next-line react/set-state-in-effect -- state is set after the fetch resolves
  useEffect(() => { void load() }, [load])

  const week = useMemo(() => days.map((d) => {
    const stops = plan ? stopsForDay(d, plan.regulars, plan.holds) : []
    return { day: d, stops, drive: routeMinutes(stops), saved: savedByBookings(stops) }
  }), [days, plan])
  const current = week.find((w) => w.day === day) ?? week[0]
  const weekSaved = week.reduce((s, w) => s + w.saved, 0)
  const booked = week.reduce((s, w) => s + w.stops.filter((x) => x.kind === 'booked').length, 0)

  return (
    <main id="main">
      <section className="hero">
        <FitText as="p" className="kicker" max={12} min={9} rows={[`${SHOP.name.toUpperCase()} · NEXT TWO WEEKS`]} />
        <FitText
          as="h1"
          className="display"
          max={132}
          rows={["THE VAN'S ROUTE", 'EVERY STOP IN THE ORDER IT IS DRIVEN']}
          narrow={["THE VAN'S ROUTE", 'EVERY STOP', 'IN THE ORDER', 'IT IS DRIVEN']}
          uniformFrom={1}
        />
      </section>

      {failed && (
        <div className="banner banner-error" role="alert">
          <p>The van's calendar did not load. It may be waking up.</p>
          <button className="btn btn-quiet" onClick={load}>Try again</button>
        </div>
      )}

      <div className="stats" aria-live="polite">
        <Stat value={plan ? minutes(weekSaved) : '…'} label="DRIVING SAVED BY ROUTE BOOKINGS" strong />
        <Stat value={plan ? String(booked) : '…'} label="NEW BOOKINGS IN TWO WEEKS" />
        <Stat value={plan ? minutes(week.reduce((s, w) => s + w.drive, 0)) : '…'} label="DRIVING, DEPOT TO DEPOT" />
      </div>

      <div className="days days-van" role="tablist" aria-label="Day">
        {week.map((w) => (
          <button key={w.day} role="tab" aria-selected={w.day === day}
            className={`day${w.day === day ? ' is-on' : ''}`} onClick={() => setDay(w.day)}>
            <span className="day-wd">{weekdayShort(w.day)}</span>
            <span className="day-n">{dateNum(w.day)}</span>
            <span className="day-tag">{w.stops.length} STOPS</span>
          </button>
        ))}
      </div>

      <div className="work">
        <div className="map-col">
          <div className="map-card">
            <CityMap stops={current.stops} label={`The van's route on ${dayLabel(current.day)}`} />
            <div className="map-legend">
              <span className="legend-item"><i className="sw sw-route" />{dayLabel(current.day)}</span>
              <span className="legend-item legend-num">{minutes(current.drive)} OF DRIVING</span>
              {current.saved > 0 && <span className="legend-item legend-num">{minutes(current.saved)} SAVED</span>}
            </div>
          </div>
        </div>
        <div className="steps">
          <ol className="run" aria-label={`Stops on ${dayLabel(current.day)}`}>
            <li className="run-depot"><span className="run-time">7:45 AM</span><span className="run-what">LEAVES {zoneById(SHOP.depot)!.name.toUpperCase()}</span></li>
            {current.stops.map((s, i) => {
              const prev = i === 0 ? SHOP.depot : current.stops[i - 1].zone
              const b = bookings.find((x) => x.day === current.day && x.slot === s.slot && x.status !== 'declined')
              return (
                <li key={s.slot} className={`run-stop run-${s.kind}`}>
                  <span className="run-time">{SLOT_LABELS[s.slot]}</span>
                  <span className="run-what">
                    <b>{i + 1}. {zoneById(s.zone)!.name.toUpperCase()}</b>
                    <span className="run-meta">{driveMinutes(prev, s.zone)} MIN DRIVE · {s.kind === 'regular' ? 'REGULAR' : 'NEW BOOKING'}</span>
                    {b && <OwnerLine booking={b} onChange={load} />}
                  </span>
                </li>
              )
            })}
            {current.stops.length === 0 && <li className="run-empty">No stops yet. Every time this day is open.</li>}
            {current.stops.length > 0 && (
              <li className="run-depot"><span className="run-time">HOME</span><span className="run-what">BACK TO {zoneById(SHOP.depot)!.name.toUpperCase()}</span></li>
            )}
          </ol>
          <OwnerPanel state={owner} onChange={load} />
        </div>
      </div>
    </main>
  )
}

function Stat({ value, label, strong }: { value: string; label: string; strong?: boolean }) {
  return (
    <div className={`stat${strong ? ' stat-strong' : ''}`}>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

function OwnerLine({ booking: b, onChange }: { booking: Booking; onChange: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  async function set(status: Booking['status']) {
    if (!store) return
    setBusy(true)
    const ok = await store.setStatus(b.id, status)
    setBusy(false)
    setErr(!ok)
    if (ok) onChange()
  }
  return (
    <span className="owner-line">
      <span>{b.dogName} for {b.customerName} · {serviceById(b.serviceId)?.name} · {money(b.priceCents)}</span>
      <span>{b.street} · {b.contact}</span>
      {b.notes && <span className="owner-notes">{b.notes}</span>}
      {b.status === 'requested' ? (
        <span className="owner-actions">
          <button className="btn btn-small" disabled={busy} onClick={() => set('confirmed')}>Confirm</button>
          <button className="btn btn-small btn-quiet" disabled={busy} onClick={() => set('declined')}>Decline</button>
        </span>
      ) : <span className="owner-status">{b.status.toUpperCase()}</span>}
      {err && <span className="field-error" role="alert">That change did not save. Try again.</span>}
    </span>
  )
}

function OwnerPanel({ state, onChange }: { state: OwnerState; onChange: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string>()
  const [busy, setBusy] = useState(false)

  if (!store) return null
  if (state === 'owner' || state === 'not-owner') {
    return (
      <div className="owner">
        <p className="hint">{state === 'owner'
          ? 'Signed in as the shop. Names, addresses and requests show on each new booking.'
          : 'This account is signed in but is not on the shop list, so booking details stay hidden.'}</p>
        <button className="btn btn-quiet" onClick={async () => { await store!.signOut(); onChange() }}>Sign out</button>
      </div>
    )
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const r = await store!.signIn(email.trim(), password)
    setBusy(false)
    if (r.ok) { setMsg(undefined); setPassword(''); onChange() } else setMsg(r.message)
  }
  return (
    <form className="owner form" onSubmit={submit}>
      <p className="owner-title">SHOP OWNER SIGN IN</p>
      <p className="hint">The board shows the route to everyone. Customer names and addresses show only to the shop.</p>
      <div className="field"><label htmlFor="oe">Email</label>
        <input id="oe" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
      <div className="field"><label htmlFor="op">Password</label>
        <input id="op" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
      {msg && <p className="form-error" role="alert">{msg}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  )
}
