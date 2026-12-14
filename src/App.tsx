import { useEffect, useState } from 'react'
import { Book } from './pages/Book.tsx'
import { Van } from './pages/Van.tsx'
import { SHOP } from './config/shop.ts'
import { store } from './data/store.ts'

type Route = '/' | '/van'
const read = (): Route => (location.pathname.replace(/\/+$/, '') === '/van' ? '/van' : '/')

export default function App() {
  const [route, setRoute] = useState<Route>(read)

  useEffect(() => {
    const onPop = () => setRoute(read())
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    document.title = route === '/van' ? `The van's route · ${SHOP.name}` : `Book a groom · ${SHOP.name}`
  }, [route])

  function go(to: Route) {
    if (to === route) return
    history.pushState(null, '', to)
    setRoute(to)
    scrollTo({ top: 0 })
  }

  const link = (to: Route, label: string) => (
    <a href={to} aria-current={route === to ? 'page' : undefined}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(to) }}>{label}</a>
  )

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <div className="ribbon">
        <span className="ribbon-wide">SAMPLE SHOP · {SHOP.town.toUpperCase()} IS A MADE UP TOWN · REQUESTS HERE BOOK NO REAL GROOM</span>
        <span className="ribbon-narrow">SAMPLE SHOP · NO REAL GROOM IS BOOKED</span>
      </div>
      <header className="top">
        <a className="brand" href="/" onClick={(e) => { e.preventDefault(); go('/') }} aria-label="On My Way, home">
          <Mark />
          <span className="brand-word">ON MY WAY</span>
        </a>
        <nav aria-label="Main">
          {link('/', 'BOOK')}
          {link('/van', "THE VAN'S ROUTE")}
        </nav>
      </header>
      {store?.mode === 'local' && <div className="devnote">LOCAL DEVELOPMENT · BOOKINGS STAY IN THIS BROWSER</div>}
      {route === '/van' ? <Van /> : <Book />}
      <footer className="foot">
        <span className="foot-brand"><Mark /> ON MY WAY</span>
        <span>ROUTE AWARE BOOKING FOR SERVICES THAT COME TO YOU</span>
        <span>BROCKCHAIN VIA ESLABÓN GROUP</span>
      </footer>
    </>
  )
}

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M6 24 C10 10 22 22 26 8" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="6" cy="24" r="4" fill="var(--route)" />
      <circle cx="26" cy="8" r="4" fill="currentColor" />
    </svg>
  )
}
