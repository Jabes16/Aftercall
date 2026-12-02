type LandingProps = {
  onOpenApp: () => void
}

export function Landing({ onOpenApp }: LandingProps) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="brand" style={{ marginBottom: '1.4rem' }}>
          <span className="brand-mark" aria-hidden>
            A
          </span>
          <span className="brand-name">Aftercall</span>
        </div>
        <h1>Notes out. Owners in.</h1>
        <p>
          Paste messy meeting notes. Aftercall pulls owners, deadlines, and next
          steps you can edit and copy in seconds.
        </p>
        <div className="hero-cta">
          <button type="button" className="btn btn-primary" onClick={onOpenApp}>
            Open the workspace
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() =>
              document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' })
            }
          >
            See how it works
          </button>
        </div>
      </div>

      <div className="hero-stage" aria-hidden>
        <div className="product-frame">
          <div className="product-chrome">
            <span />
            <span />
            <span />
          </div>
          <div className="product-body">
            <div className="fake-notes">{`Maya: Will share onboarding draft by Thursday.
Jordan: Review pricing FAQ before Friday.
Action: Book customer interviews — Maya
- [ ] Follow up with Acme by EOD`}</div>
            <div className="fake-actions">
              <div className="fake-item">
                <strong>Share onboarding draft</strong>
                <div className="fake-meta">
                  <span className="chip">Maya</span>
                  <span className="chip due">Thursday</span>
                </div>
              </div>
              <div className="fake-item">
                <strong>Review pricing FAQ</strong>
                <div className="fake-meta">
                  <span className="chip">Jordan</span>
                  <span className="chip due">Friday</span>
                </div>
              </div>
              <div className="fake-item">
                <strong>Follow up with Acme</strong>
                <div className="fake-meta">
                  <span className="chip due">EOD</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
