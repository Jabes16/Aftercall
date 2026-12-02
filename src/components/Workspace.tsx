import { useMemo, useState, type FormEvent } from 'react'
import {
  SAMPLE_NOTES,
  extractActionItems,
  type ActionItem,
} from '../lib/extract'
import {
  FREE_LIMIT,
  canExtract,
  getRemainingFreeRuns,
  getWaitlistEmail,
  recordExtraction,
  saveWaitlistEmail,
} from '../lib/usage'

type WorkspaceProps = {
  onBack: () => void
}

export function Workspace({ onBack }: WorkspaceProps) {
  const [notes, setNotes] = useState(SAMPLE_NOTES)
  const [items, setItems] = useState<ActionItem[]>([])
  const [remaining, setRemaining] = useState(getRemainingFreeRuns())
  const [toast, setToast] = useState<string | null>(null)
  const [showPaywall, setShowPaywall] = useState(false)
  const [waitlistEmail, setWaitlistEmail] = useState(getWaitlistEmail() ?? '')
  const [waitlisted, setWaitlisted] = useState(Boolean(getWaitlistEmail()))

  const markdown = useMemo(() => {
    if (!items.length) return ''
    return items
      .map((item) => {
        const bits = [`- [ ] ${item.text}`]
        if (item.owner) bits.push(`(@${item.owner})`)
        if (item.due) bits.push(`— due ${item.due}`)
        return bits.join(' ')
      })
      .join('\n')
  }, [items])

  function flash(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(null), 1800)
  }

  function runExtract() {
    if (!canExtract()) {
      setShowPaywall(true)
      return
    }

    const next = extractActionItems(notes)
    recordExtraction()
    setRemaining(getRemainingFreeRuns())
    setItems(next)
    flash(next.length ? `${next.length} action items found` : 'No clear actions found')
  }

  function updateItem(id: string, patch: Partial<ActionItem>) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  function removeItem(id: string) {
    setItems((current) => current.filter((item) => item.id !== id))
  }

  async function copyMarkdown() {
    if (!markdown) return
    await navigator.clipboard.writeText(markdown)
    flash('Copied as Markdown')
  }

  function onWaitlistSubmit(event: FormEvent) {
    event.preventDefault()
    const email = waitlistEmail.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      flash('Enter a valid email')
      return
    }
    saveWaitlistEmail(email)
    setWaitlisted(true)
    flash('You are on the Pro waitlist')
  }

  return (
    <section className="workspace">
      <div className="workspace-header">
        <div>
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            ← Aftercall
          </button>
          <h1>Workspace</h1>
          <p>Paste notes, extract actions, edit owners and dates, copy the list.</p>
        </div>
        <div className="usage-pill">
          {remaining} of {FREE_LIMIT} free runs left today
        </div>
      </div>

      <div className="board">
        <div className="panel">
          <div className="panel-top">
            <h2>Meeting notes</h2>
          </div>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            aria-label="Meeting notes"
            placeholder="Paste transcript or rough notes…"
          />
          <div className="toolbar">
            <button type="button" className="btn btn-primary" onClick={runExtract}>
              Extract actions
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setNotes(SAMPLE_NOTES)}
            >
              Load sample
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setNotes('')
                setItems([])
              }}
            >
              Clear
            </button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-top">
            <h2>Action items</h2>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={copyMarkdown}
              disabled={!items.length}
            >
              Copy Markdown
            </button>
          </div>

          <div className="action-list">
            {!items.length ? (
              <div className="empty">
                <strong>Nothing extracted yet</strong>
                Run extract to pull owners, deadlines, and next steps from the left.
              </div>
            ) : (
              items.map((item, index) => (
                <article
                  className="action-card"
                  key={item.id}
                  style={{ animationDelay: `${index * 40}ms` }}
                >
                  <div className="action-meta">
                    <div className="field">
                      <label htmlFor={`owner-${item.id}`}>Owner</label>
                      <input
                        id={`owner-${item.id}`}
                        value={item.owner ?? ''}
                        onChange={(event) =>
                          updateItem(item.id, {
                            owner: event.target.value || null,
                          })
                        }
                        placeholder="Unassigned"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`due-${item.id}`}>Due</label>
                      <input
                        id={`due-${item.id}`}
                        value={item.due ?? ''}
                        onChange={(event) =>
                          updateItem(item.id, {
                            due: event.target.value || null,
                          })
                        }
                        placeholder="No date"
                      />
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Remove action"
                      onClick={() => removeItem(item.id)}
                    >
                      ×
                    </button>
                  </div>
                  <textarea
                    value={item.text}
                    onChange={(event) =>
                      updateItem(item.id, { text: event.target.value })
                    }
                    aria-label="Action text"
                  />
                </article>
              ))
            )}
          </div>
        </div>
      </div>

      <div id="how" className="footer">
        <span>Brand-only product. No founder page. Your notes stay in this browser.</span>
        <button type="button" className="btn btn-ghost" onClick={() => setShowPaywall(true)}>
          Aftercall Pro — $9/mo
        </button>
      </div>

      {showPaywall ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setShowPaywall(false)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pro-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="pro-title">Aftercall Pro</h3>
            <div className="price">
              <strong>$9</strong>
              <span>/ month</span>
            </div>
            <p>
              Unlimited extractions runs, saved workspaces, and reminder exports.
              Payments connect through Stripe under your brand — public site stays
              anonymous. Join the waitlist and we will open checkout next.
            </p>
            {waitlisted ? (
              <p>You are on the list{waitlistEmail ? ` as ${waitlistEmail}` : ''}.</p>
            ) : (
              <form onSubmit={onWaitlistSubmit}>
                <input
                  type="email"
                  value={waitlistEmail}
                  onChange={(event) => setWaitlistEmail(event.target.value)}
                  placeholder="you@brand.email"
                  required
                />
                <button type="submit" className="btn btn-primary">
                  Join Pro waitlist
                </button>
              </form>
            )}
            <div className="toolbar">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowPaywall(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}
    </section>
  )
}
