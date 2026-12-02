import { useState } from 'react'
import { Landing } from './components/Landing'
import { Workspace } from './components/Workspace'
import './styles/global.scss'

type View = 'landing' | 'app'

export default function App() {
  const [view, setView] = useState<View>('landing')

  return (
    <div className="app-shell">
      {view === 'landing' ? (
        <>
          <nav className="nav" aria-label="Primary">
            <a className="brand" href="/" onClick={(event) => event.preventDefault()}>
              <span className="brand-mark" aria-hidden>
                A
              </span>
              <span className="brand-name">Aftercall</span>
            </a>
            <div className="nav-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setView('app')}
              >
                Open app
              </button>
            </div>
          </nav>
          <Landing onOpenApp={() => setView('app')} />
          <footer className="footer">
            <span>Aftercall — meeting notes to action items</span>
            <span>Built to stay brand-first and faceless</span>
          </footer>
        </>
      ) : (
        <Workspace onBack={() => setView('landing')} />
      )}
    </div>
  )
}
