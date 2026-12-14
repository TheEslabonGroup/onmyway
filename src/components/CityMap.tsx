import { SHOP, ZONES, zoneById, type ZoneId } from '../config/shop.ts'
import type { Stop } from '../lib/route.ts'

interface Props {
  stops: Stop[]
  /** The visitor's neighborhood. */
  you?: ZoneId
  /** A slot being considered: drawn as the van's new legs through `you`. */
  candidateSlot?: number
  onPick?: (zone: ZoneId) => void
  label: string
}

const P = (x: number, y: number): [number, number] => [40 + x * 100, 1010 - y * 100]
const at = (id: ZoneId) => {
  const z = zoneById(id)!
  return P(z.x, z.y)
}

/** A gentle curve from a to b, bowed to one side, so a route reads as roads rather than a chart. */
function leg(a: [number, number], b: [number, number], bow = 0.12) {
  const [x1, y1] = a
  const [x2, y2] = b
  const mx = (x1 + x2) / 2 - (y2 - y1) * bow
  const my = (y1 + y2) / 2 + (x2 - x1) * bow
  return `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`
}

const RIVER = (() => {
  const pts = [P(-0.4, 5.2), P(2.2, 4.7), P(3.9, 4.0), P(5.6, 3.55), P(7.6, 3.05), P(9.7, 2.75), P(12.6, 3.1)]
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1]
    const [x, y] = pts[i]
    d += ` C${px + (x - px) / 2} ${py} ${px + (x - px) / 2} ${y} ${x} ${y}`
  }
  return d
})()

// Label side per neighborhood, chosen by eye so no two labels collide.
const LABEL: Partial<Record<ZoneId, 'above' | 'below' | 'left' | 'right'>> = {
  'kettle-lake': 'below', 'orchard-gate': 'left', 'quarry-hill': 'above', 'old-mill': 'below',
  'sawyer-heights': 'below', 'north-commons': 'below', 'riverside': 'below', 'heron-flats': 'below',
  'fairgrounds': 'above', 'lantern-row': 'above', 'juniper-park': 'above', 'birchwood': 'above',
}

export function CityMap({ stops, you, candidateSlot, onPick, label }: Props) {
  // The day in route order, with the visitor slotted in when a time is being considered.
  const seq: { zone: ZoneId; mine?: boolean }[] = stops.map((s) => ({ zone: s.zone }))
  if (you && candidateSlot !== undefined) {
    const i = stops.findIndex((s) => s.slot > candidateSlot)
    seq.splice(i < 0 ? seq.length : i, 0, { zone: you, mine: true })
  }
  const path: { zone: ZoneId; mine?: boolean }[] = seq.length ? [{ zone: SHOP.depot }, ...seq, { zone: SHOP.depot }] : []
  const legs = path.slice(1).map((p, i) => ({
    d: leg(at(path[i].zone), at(p.zone)),
    mine: !!(p.mine || path[i].mine),
  }))
  const order = new Map<string, number>()
  seq.forEach((s, i) => { if (!order.has(s.zone)) order.set(s.zone, i + 1) })

  return (
    <svg className="city" viewBox="0 0 1260 1020" role="group" aria-label={label}>
      <defs>
        <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M50 0H0V50" fill="none" stroke="var(--map-grid)" strokeWidth="1" />
        </pattern>
        <pattern id="orchard" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="11" cy="11" r="3.2" fill="var(--map-park-dot)" />
        </pattern>
      </defs>
      <rect width="1260" height="1020" fill="var(--map-land)" />
      <rect width="1260" height="1020" fill="url(#grid)" />

      {/* Parks, the orchard and the lake */}
      <path d="M250 330 q70 -60 160 -20 q60 40 20 110 q-50 60 -140 30 q-80 -40 -40 -120z" fill="var(--map-park)" />
      <path d="M1080 340 q90 -10 120 60 q10 90 -70 110 q-90 10 -110 -60 q-20 -80 60 -110z" fill="url(#orchard)" />
      <path d="M960 70 q110 -30 180 20 q50 60 -10 110 q-90 50 -190 10 q-70 -40 20 -140z" fill="var(--map-water)" />
      <path d="M740 840 q60 -20 110 10 q30 40 -20 70 q-70 20 -100 -20 q-10 -40 10 -60z" fill="var(--map-park)" />

      {/* Arterials */}
      <g fill="none" stroke="var(--map-road)" strokeWidth="10" strokeLinecap="round">
        <path d="M0 640 C300 600 500 520 640 510 S1000 520 1260 380" />
        <path d="M560 1020 C580 820 600 640 640 510 S700 200 560 0" />
        <path d="M200 1020 C260 820 300 640 380 440 S500 120 400 0" />
        <path d="M940 1020 C960 860 980 720 960 640 S1000 300 1100 0" />
      </g>
      <path d={RIVER} fill="none" stroke="var(--map-water)" strokeWidth="46" strokeLinecap="round" />
      <path d={RIVER} fill="none" stroke="var(--map-water-edge)" strokeWidth="2" strokeDasharray="2 14" />

      {/* The van's day */}
      <g fill="none" strokeLinecap="round">
        {legs.map((l, i) => (
          <path key={`base-${i}`} d={l.d} stroke="var(--paper)" strokeWidth="18" />
        ))}
        {legs.map((l, i) => (
          <path key={`leg-${i}`} d={l.d} className={l.mine ? 'leg leg-mine' : 'leg'} strokeWidth={l.mine ? 9 : 7} />
        ))}
      </g>

      {/* Neighborhoods */}
      {ZONES.map((z) => {
        const [x, y] = P(z.x, z.y)
        const side = LABEL[z.id] ?? 'below'
        const isDepot = z.id === SHOP.depot
        const isYou = z.id === you
        const n = order.get(z.id)
        const lx = side === 'left' ? x - 30 : side === 'right' ? x + 30 : x
        const ly = side === 'above' ? y - 34 : side === 'below' ? y + 48 : y + 8
        const anchor = side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle'
        const pick = onPick ? () => onPick(z.id) : undefined
        return (
          <g
            key={z.id}
            className={`pin${isYou ? ' pin-you' : ''}${pick ? ' pin-pick' : ''}`}
            onClick={pick}
            onKeyDown={pick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick() } } : undefined}
            tabIndex={pick ? 0 : undefined}
            role={pick ? 'button' : undefined}
            aria-pressed={pick ? isYou : undefined}
            aria-label={pick ? `${z.name}${isYou ? ', selected' : ''}` : undefined}
          >
            {pick && <circle cx={x} cy={y} r="46" fill="transparent" />}
            {isYou && <circle cx={x} cy={y} r="30" className="pin-halo" />}
            {isDepot
              ? <rect x={x - 17} y={y - 17} width="34" height="34" rx="6" className="pin-depot" />
              : <circle cx={x} cy={y} r={isYou ? 17 : 13} className="pin-dot" />}
            {n !== undefined && !isDepot && (
              <text x={x} y={y + 6} textAnchor="middle" className="pin-num">{n}</text>
            )}
            {isDepot && <text x={x} y={y + 6} textAnchor="middle" className="pin-num pin-num-depot">V</text>}
            <text x={lx} y={ly} textAnchor={anchor} className="pin-label">{z.name.toUpperCase()}</text>
          </g>
        )
      })}
    </svg>
  )
}
