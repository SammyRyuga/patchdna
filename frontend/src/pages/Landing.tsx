import { useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronRight, Database, GitCompareArrows, Terminal, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Brand, repository } from '../Brand'

const replay = [
  {
    label: 'Diagnose', title: 'Connections are still checked out.',
    detail: 'Billing sees pool exhaustion. Connections remain held after traffic drains, which points to a cleanup leak.',
    icon: Terminal, tone: 'warn',
  },
  {
    label: 'Recall', title: 'Increasing the pool already failed.',
    detail: 'An earlier Checkout test left all eight connections checked out after the same symptom. The replay surfaces that result before choosing a repair.',
    icon: Database, tone: 'warn',
  },
  {
    label: 'Verify', title: 'Restore connection cleanup.',
    detail: 'Run the cleanup repair against the Checkout fixture. All 24 requests are served and no connections remain checked out.',
    icon: Check, tone: 'good',
  },
]

export function Landing() {
  const [step, setStep] = useState(0)
  const current = replay[step]
  const Icon = current.icon
  return <div className="landing">
    <a className="skip" href="#main">Skip to content</a>
    <header className="landing-nav content-width">
      <Brand />
      <nav aria-label="Product">
        <a href="#replay">Incident replay</a>
        <a href="#method">How it works</a>
        <a href={repository}>GitHub <ArrowUpRight size={13} aria-hidden="true" /></a>
      </nav>
      <Link className="nav-console" to="/dashboard">Open console <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </header>
    <main id="main" tabIndex={-1}>
      <section className="hero content-width" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="product-label"><span className="status-dot green" /> Incident response with memory</p>
          <h1 id="hero-title">The AI that<br className="hero-break" /> remembers the <em>fixes that failed.</em></h1>
          <p className="hero-description">Find out what went wrong, see which repairs already failed, and test the next fix before calling the incident resolved.</p>
          <div className="hero-actions">
            <Link className="button primary" to="/workbench?scenario=checkout&guide=1">Run guided demo <ArrowRight size={19} /></Link>
            <a className="hero-secondary" href="#replay">Inspect the replay <ArrowDown size={15} /></a>
          </div>
        </div>
        <section className="replay-shell" id="replay" aria-label="Interactive synthetic incident replay">
          <div className="replay-art">
            <div><span>PATCHDNA / CASE REPLAY</span><h2>Connection exhaustion</h2></div>
            <span className="replay-kind">Synthetic replay</span>
          </div>
          <div className="replay-interior">
            <div className="replay-steps" role="group" aria-label="Replay steps">
              {replay.map((entry, index) => <button key={entry.label} type="button" aria-pressed={index === step} onClick={() => setStep(index)}>
                <span>0{index + 1}</span>{entry.label}
              </button>)}
            </div>
            <div className={`replay-focus ${current.tone}`} aria-live="polite">
              <span className="replay-icon"><Icon size={20} aria-hidden="true" /></span>
              <div><h3>{current.title}</h3><p>{current.detail}</p></div>
            </div>
            <div className="replay-footer">
              <span><Terminal size={14} /> checkout-api <ArrowRight size={12} /> billing-worker</span>
              {step < replay.length - 1
                ? <button type="button" onClick={() => setStep(step + 1)}>Next step <ChevronRight size={15} /></button>
                : <Link to="/workbench?scenario=checkout&guide=1">Run this case <ArrowRight size={15} /></Link>}
            </div>
          </div>
        </section>
      </section>

      <section className="decision-band" id="method" aria-labelledby="method-title">
        <div className="content-width decision-grid">
          <div className="decision-intro">
            <p className="product-label"><GitCompareArrows size={15} /> Checkout fixture</p>
            <h2 id="method-title">One incident.<br />Two decisions.</h2>
            <p>Use the same failure conditions to see what each repair actually changes.</p>
            <Link to="/compare">Open the comparison <ArrowUpRight size={16} /></Link>
          </div>
          <div className="decision-results">
            <article>
              <span className="decision-state failed"><TriangleAlert size={15} /> Failed verification</span>
              <h3>Increase pool capacity</h3>
              <p>Eight connections were still checked out after traffic drained.</p>
            </article>
            <article>
              <span className="decision-state passed"><Check size={15} /> Passed verification</span>
              <h3>Restore connection cleanup</h3>
              <p>All 24 requests were served and no connections remained checked out.</p>
            </article>
          </div>
        </div>
      </section>
    </main>
    <footer className="landing-footer content-width">
      <Brand /><span>Investigation and verification with Hindsight memory.</span>
      <a href={repository}>Source code <ArrowUpRight size={15} /></a>
    </footer>
  </div>
}
