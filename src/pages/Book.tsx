import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { SERVICES, SHOP, SLOT_LABELS, ZONES, serviceById, zoneById, type ZoneId } from '../config/shop.ts'
import { addDays, dayOptions, priceFor, routeMinutes, stopsForDay, workdaysFrom, type SlotOption } from '../lib/route.ts'
import { dayLabel, dayLong, dateNum, minutes, money, monthShort, today, weekdayShort } from '../lib/format.ts'
import { store } from '../data/store.ts'
import type { Plan } from '../data/types.ts'
import { CityMap } from '../components/CityMap.tsx'
import { FitText } from '../components/FitText.tsx'

type Load = { state: 'loading' } | { state: 'ready'; plan: Plan } | { state: 'error' }
type Send = { state: 'idle' } | { state: 'sending' } | { state: 'error'; message: string } | { state: 'done' }

interface Details { dogName: string; customerName: string; contact: string; street: string; notes: string }
const EMPTY: Details = { dogName: '', customerName: '', contact: '', street: '', notes: '' }

function validate(d: Details): Partial<Record<keyof Details, string>> {
  const e: Partial<Record<keyof Details, string>> = {}
  if (!d.dogName.trim()) e.dogName = 'Tell us who is getting groomed.'
  if (!d.customerName.trim()) e.customerName = 'Add your name so the groomer knows who to ask for.'
  const c = d.contact.trim()
  const digits = c.replace(/\D/g, '')
  if (!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) || digits.length >= 10)) e.contact = 'Add a phone number with area code, or an email.'
  if (d.street.trim().length < 3) e.street = 'Add the street address where the van should park.'
  return e
}

export function Book() {
  const from = useMemo(() => today(), [])
  const days = useMemo(() => workdaysFrom(from, SHOP.horizonDays), [from])
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [zone, setZone] = useState<ZoneId | undefined>()
  const [serviceId, setServiceId] = useState<string>('full')
  const [picked, setDay] = useState<string | undefined>()
  const [slot, setSlot] = useState<number | undefined>()
  const [details, setDetails] = useState<Details>(EMPTY)
  const [touched, setTouched] = useState(false)
  const [send, setSend] = useState<Send>({ state: 'idle' })
  const [notice, setNotice] = useState<string>()
  const whenRef = useRef<HTMLElement>(null)
  const detailsRef = useRef<HTMLElement>(null)

  const fetchPlan = useCallback(async () => {
    if (!store) { queueMicrotask(() => setLoad({ state: 'error' })); return }
    try {
      const plan = await store.loadPlan(addDays(from, 1), addDays(from, 30))
      setLoad({ state: 'ready', plan })
    } catch {
      setLoad({ state: 'error' })
    }
  }, [from])

  // Loading the van's calendar is the external system this page keeps in step with.
  // oxlint-disable-next-line react/set-state-in-effect -- state is set after the fetch resolves
  useEffect(() => { void fetchPlan() }, [fetchPlan])
  const retry = () => { setLoad({ state: 'loading' }); void fetchPlan() }

  const plan = load.state === 'ready' ? load.plan : undefined
  const service = serviceById(serviceId)!

  // Every day's options for this neighborhood, and the best day to suggest.
  const week = useMemo(() => {
    if (!plan || !zone) return []
    return days.map((d) => {
      const opts = dayOptions(d, zone, plan.regulars, plan.holds)
      const open = opts.filter((o) => o.open)
      const otw = open.filter((o) => o.onTheWay)
      const best = Math.max(0, ...open.map((o) => o.saved))
      return { day: d, opts, open: open.length, otw: otw.length, best }
    })
  }, [plan, zone, days])

  const bestDay = useMemo(() => {
    const ranked = [...week].filter((w) => w.otw > 0).sort((a, b) => b.best - a.best)
    return ranked[0]?.day
  }, [week])

  // Until the visitor picks a day, show the one that suits the route best.
  const day = picked && week.find((w) => w.day === picked && w.open > 0) ? picked : (bestDay ?? week.find((w) => w.open > 0)?.day)

  // Keep the chosen day in view inside the strip, without moving the page.
  const daysRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = daysRef.current
    const on = strip?.querySelector<HTMLElement>('.day.is-on')
    if (strip && on) strip.scrollTo({ left: on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' })
  }, [day, zone])

  const options: SlotOption[] = week.find((w) => w.day === day)?.opts ?? []
  const chosen = slot !== undefined ? options[slot] : undefined
  const stops = plan && day ? stopsForDay(day, plan.regulars, plan.holds) : []
  const price = chosen ? priceFor(service.priceCents, chosen) : service.priceCents
  const errors = validate(details)
  const canSend = !!(zone && day && chosen?.open && Object.keys(errors).length === 0)

  function pickZone(z: ZoneId) {
    setZone(z)
    setDay(undefined)
    setSlot(undefined)
    setSend({ state: 'idle' })
    setNotice(undefined)
    requestAnimationFrame(() => whenRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  function pickSlot(i: number) {
    setSlot(i)
    setNotice(undefined)
    requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!store || !zone || !day || !chosen) return
    if (!canSend) return
    setSend({ state: 'sending' })
    const res = await store.requestBooking({
      day, slot: chosen.slot, zone, serviceId, priceCents: price, onTheWay: chosen.onTheWay,
      detourMinutes: chosen.detour, savedMinutes: chosen.saved,
      customerName: details.customerName.trim(), contact: details.contact.trim(), street: details.street.trim(),
      dogName: details.dogName.trim(), notes: details.notes.trim(),
    }).catch(() => ({ ok: false as const, reason: 'offline' as const }))
    if (res.ok) { setSend({ state: 'done' }); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    if (res.reason === 'taken') {
      setSend({ state: 'idle' })
      setSlot(undefined)
      setNotice('Someone booked that time a moment ago. The times below are fresh, so pick another.')
      await fetchPlan()
      whenRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    setSend({
      state: 'error',
      message: res.reason === 'offline'
        ? 'Booking is not answering right now. Your details are still here, so try again in a minute.'
        : 'Something in the form did not go through. Check each field and send it again.',
    })
  }

  if (send.state === 'done' && zone && day && chosen) {
    return (
      <Confirmation
        zone={zone} day={day} option={chosen} price={price} serviceName={service.name}
        dogName={details.dogName.trim()} stops={stops}
        onAgain={() => { setSend({ state: 'idle' }); setSlot(undefined); setDetails(EMPTY); setTouched(false); fetchPlan() }}
      />
    )
  }

  return (
    <main id="main">
      <section className="hero">
        <FitText as="p" className="kicker" max={12} min={9} rows={[`${SHOP.name.toUpperCase()} · ${SHOP.town.toUpperCase()}`]} />
        <FitText
          as="h1"
          className="display"
          max={132}
          rows={['BOOK THE GROOM', 'WHEN THE VAN IS ALREADY ON YOUR STREET']}
          narrow={['BOOK THE GROOM', 'WHEN THE VAN', 'IS ALREADY', 'ON YOUR STREET']}
          uniformFrom={1}
        />
        <FitText
          as="p"
          className="sub"
          max={22}
          rows={['PICK YOUR NEIGHBORHOOD AND WE SHOW YOU WHERE THE VAN WILL BE.', `TIMES ON ITS ROUTE ARE ${money(SHOP.onTheWayDiscountCents)} LESS, BECAUSE NOBODY DRIVES ACROSS TOWN FOR THEM.`]}
          narrow={['PICK YOUR NEIGHBORHOOD.', 'SEE WHERE THE VAN WILL BE.', `TIMES ON ITS ROUTE ARE ${money(SHOP.onTheWayDiscountCents)} LESS.`]}
          uniformFrom={0}
        />
      </section>

      {load.state === 'error' && (
        <div className="banner banner-error" role="alert">
          <p>Live times did not load. The booking calendar may be waking up.</p>
          <button className="btn btn-quiet" onClick={retry}>Try again</button>
        </div>
      )}

      <div className="work">
        <div className="map-col">
          <div className="map-card">
            <CityMap
              stops={stops}
              you={zone}
              candidateSlot={chosen?.open ? chosen.slot : undefined}
              onPick={pickZone}
              label={`Map of ${SHOP.town}. Choose your neighborhood.`}
            />
            <div className="map-legend" aria-live="polite">
              {!zone && <span>TAP YOUR NEIGHBORHOOD ON THE MAP</span>}
              {zone && day && (
                <>
                  <span className="legend-item"><i className="sw sw-route" />THE VAN ON {dayLabel(day)}</span>
                  {chosen?.open && <span className="legend-item"><i className="sw sw-mine" />YOUR STOP</span>}
                  <span className="legend-item legend-num">{minutes(routeMinutes(stops))} OF DRIVING BOOKED</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="steps">
          <section className="step" aria-labelledby="s1">
            <header className="step-head">
              <span className="step-n">01</span>
              <h2 id="s1">WHERE IS THE DOG?</h2>
            </header>
            <div className="chips" role="group" aria-label="Neighborhood">
              {ZONES.map((z) => (
                <button
                  key={z.id}
                  className={`chip${zone === z.id ? ' is-on' : ''}`}
                  aria-pressed={zone === z.id}
                  onClick={() => pickZone(z.id)}
                >{z.name}</button>
              ))}
            </div>
          </section>

          <section className="step" aria-labelledby="s2">
            <header className="step-head">
              <span className="step-n">02</span>
              <h2 id="s2">WHAT DOES THE DOG NEED?</h2>
            </header>
            <div className="services" role="radiogroup" aria-label="Service">
              {SERVICES.map((s) => (
                <button
                  key={s.id}
                  role="radio"
                  aria-checked={serviceId === s.id}
                  className={`service${serviceId === s.id ? ' is-on' : ''}`}
                  onClick={() => setServiceId(s.id)}
                >
                  <span className="service-name">{s.name}</span>
                  <span className="service-blurb">{s.blurb}</span>
                  <span className="service-meta">{s.minutes} MIN · FROM {money(s.priceCents - SHOP.onTheWayDiscountCents)}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="step" aria-labelledby="s3" ref={whenRef}>
            <header className="step-head">
              <span className="step-n">03</span>
              <h2 id="s3">WHEN WORKS?</h2>
            </header>
            {!zone && <p className="hint">Choose your neighborhood first. Times depend on where the van already is.</p>}
            {zone && load.state === 'loading' && <p className="hint" aria-live="polite">Reading the van's calendar…</p>}
            {notice && <p className="hint hint-warn" role="status">{notice}</p>}
            {zone && plan && (
              <>
                <div className="days" role="tablist" aria-label="Day" ref={daysRef}>
                  {week.map((w) => (
                    <button
                      key={w.day}
                      role="tab"
                      aria-selected={w.day === day}
                      disabled={w.open === 0}
                      className={`day${w.day === day ? ' is-on' : ''}${w.otw ? ' has-otw' : ''}`}
                      onClick={() => { setDay(w.day); setSlot(undefined) }}
                    >
                      <span className="day-wd">{weekdayShort(w.day)}</span>
                      <span className="day-n">{dateNum(w.day)}</span>
                      <span className="day-m">{monthShort(w.day)}</span>
                      <span className="day-tag">{w.open === 0 ? 'FULL' : w.otw ? `${w.otw} ON ROUTE` : `${w.open} OPEN`}</span>
                    </button>
                  ))}
                </div>
                {day === bestDay && <p className="best">BEST DAY FOR {zoneById(zone)!.name.toUpperCase()}: {dayLabel(day)}</p>}
                <ul className="slots" role="list">
                  {options.map((o) => (
                    <li key={o.slot}>
                      <button
                        className={`slot${slot === o.slot ? ' is-on' : ''}${o.onTheWay ? ' is-otw' : ''}`}
                        disabled={!o.open}
                        aria-pressed={slot === o.slot}
                        onClick={() => pickSlot(o.slot)}
                      >
                        <span className="slot-time">{SLOT_LABELS[o.slot]}</span>
                        <span className="slot-why">
                          {!o.open ? 'BOOKED' : o.onTheWay
                            ? (o.after ? `ON THE WAY FROM ${zoneById(o.after)!.name.toUpperCase()}` : 'ON THE WAY TO THE NEXT STOP')
                            : `${o.detour} MIN EXTRA DRIVING`}
                        </span>
                        <span className="slot-price">
                          {o.open && (o.onTheWay
                            ? <><s>{money(service.priceCents)}</s> {money(priceFor(service.priceCents, o))}</>
                            : money(service.priceCents))}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="step" aria-labelledby="s4" ref={detailsRef}>
            <header className="step-head">
              <span className="step-n">04</span>
              <h2 id="s4">WHO ARE WE GROOMING?</h2>
            </header>
            <form className="form" onSubmit={submit} noValidate>
              <Field id="dog" label="Dog's name" value={details.dogName} error={touched ? errors.dogName : undefined}
                onChange={(v) => setDetails({ ...details, dogName: v })} autoComplete="off" />
              <Field id="name" label="Your name" value={details.customerName} error={touched ? errors.customerName : undefined}
                onChange={(v) => setDetails({ ...details, customerName: v })} autoComplete="name" />
              <Field id="contact" label="Phone or email" value={details.contact} error={touched ? errors.contact : undefined}
                onChange={(v) => setDetails({ ...details, contact: v })} autoComplete="tel" inputMode="email" />
              <Field id="street" label="Street address" value={details.street} error={touched ? errors.street : undefined}
                onChange={(v) => setDetails({ ...details, street: v })} autoComplete="street-address" />
              <Field id="notes" label="Anything the groomer should know" value={details.notes} multiline optional
                onChange={(v) => setDetails({ ...details, notes: v })} />

              <div className="summary" aria-live="polite">
                {chosen?.open && day && zone ? (
                  <>
                    <p className="summary-line">{service.name.toUpperCase()} · {dayLabel(day)} · {SLOT_LABELS[chosen.slot]}</p>
                    <p className="summary-price">{money(price)}{chosen.onTheWay && <span className="save"> SAVES {money(SHOP.onTheWayDiscountCents)}</span>}</p>
                  </>
                ) : (
                  <p className="summary-line">{!zone ? 'PICK A NEIGHBORHOOD, THEN A TIME' : 'PICK A TIME ABOVE'}</p>
                )}
              </div>
              {send.state === 'error' && <p className="form-error" role="alert">{send.message}</p>}
              {touched && !chosen?.open && <p className="form-error" role="alert">Pick a time in step 03 first.</p>}
              <button className="btn btn-primary" type="submit" disabled={send.state === 'sending'}>
                {send.state === 'sending' ? 'Sending…' : chosen?.open && day ? `Request ${weekdayShort(day)} ${SLOT_LABELS[chosen.slot]}` : 'Request this time'}
              </button>
              <p className="fine">{SHOP.owner} confirms every request by text or email within a day. Nothing is charged online.</p>
            </form>
          </section>
        </div>
      </div>
    </main>
  )
}

function Field(props: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string
  multiline?: boolean; optional?: boolean; autoComplete?: string; inputMode?: 'email' | 'text'
}) {
  const { id, label, value, onChange, error, multiline, optional, autoComplete, inputMode } = props
  const common = {
    id, value, autoComplete, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-err` : undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  }
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}{optional && <span className="opt"> optional</span>}</label>
      {multiline ? <textarea rows={3} maxLength={600} {...common} /> : <input type="text" maxLength={160} inputMode={inputMode} {...common} />}
      {error && <span className="field-error" id={`${id}-err`}>{error}</span>}
    </div>
  )
}

function Confirmation(props: {
  zone: ZoneId; day: string; option: SlotOption; price: number; serviceName: string; dogName: string
  stops: ReturnType<typeof stopsForDay>; onAgain: () => void
}) {
  const { zone, day, option, price, serviceName, dogName, stops, onAgain } = props
  const z = zoneById(zone)!
  return (
    <main id="main" className="done">
      <section className="hero">
        <FitText as="p" className="kicker" max={12} min={9} rows={[`REQUEST SENT · ${SHOP.owner.toUpperCase()} CONFIRMS WITHIN A DAY`]} />
        <FitText
          as="h1"
          className="display"
          max={120}
          rows={[`${dogName.toUpperCase()} IS ON THE ROUTE`, `${dayLong(day)} · ${SLOT_LABELS[option.slot]}`]}
          narrow={[`${dogName.toUpperCase()}`, 'IS ON THE ROUTE', dayLabel(day), SLOT_LABELS[option.slot]]}
          uniformFrom={1}
        />
      </section>
      <div className="work">
        <div className="map-col">
          <div className="map-card">
            <CityMap stops={stops} you={zone} candidateSlot={option.slot} label={`The van's route on ${dayLabel(day)} with your stop in ${z.name}`} />
          </div>
        </div>
        <div className="steps">
          <dl className="receipt">
            <div><dt>SERVICE</dt><dd>{serviceName}</dd></div>
            <div><dt>WHERE</dt><dd>{z.name}</dd></div>
            <div><dt>PRICE</dt><dd>{money(price)}, paid after the groom</dd></div>
            <div><dt>THE VAN'S EXTRA DRIVE</dt><dd>{option.detour} minutes</dd></div>
            <div><dt>DRIVING SAVED</dt><dd>{option.saved} minutes against a trip of its own</dd></div>
          </dl>
          <p className="hint">{option.onTheWay
            ? `Your stop sits on a route the van was already driving. That is the ${money(SHOP.onTheWayDiscountCents)} off.`
            : 'Your stop adds a short drive to the van\'s day. Times marked on the way cost less next time.'}</p>
          <button className="btn btn-quiet" onClick={onAgain}>Book another dog</button>
        </div>
      </div>
    </main>
  )
}
