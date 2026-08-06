import { useEffect, useMemo, useRef, useState } from 'react'
import { COPILOT_EXAMPLES, runCopilotQuery } from '../lib/copilotEngine'
import './SanteraCopilot.css'

export default function SanteraCopilot({
  facilities = [],
  recalls = [],
  projects = [],
  onNavigate,
  onSelectFacility,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        setOpen(value => !value)
      }
      if (event.key === 'Escape') setOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 30)
  }, [open])

  const result = useMemo(() => runCopilotQuery({
    query: submittedQuery,
    facilities,
    recalls,
    projects,
  }), [facilities, projects, recalls, submittedQuery])

  function submit(nextQuery = query) {
    const value = String(nextQuery || '').trim()
    if (!value) return
    setQuery(value)
    setSubmittedQuery(value)
  }

  function openItem(item) {
    if (item.type === 'facility' && item.facility) {
      onSelectFacility?.(item.facility)
      setOpen(false)
      return
    }

    if (item.type === 'company' && item.company?.scoredFacilities?.[0]?.facility) {
      onSelectFacility?.(item.company.scoredFacilities[0].facility)
      setOpen(false)
      return
    }

    if (item.type === 'recall') onNavigate?.('recalls')
    else if (item.type === 'project') onNavigate?.('construction')
    else if (result.navigation) onNavigate?.(result.navigation)

    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        className="santera-copilot-launcher"
        onClick={() => setOpen(true)}
        aria-label="Open Santera Copilot"
      >
        <i aria-hidden="true">AI</i>
        <span>Ask Santera</span>
        <kbd>⌘J</kbd>
      </button>

      {open && (
        <div className="santera-copilot-backdrop" role="presentation" onMouseDown={() => setOpen(false)}>
          <section className="santera-copilot" role="dialog" aria-modal="true" aria-label="Santera Copilot" onMouseDown={event => event.stopPropagation()}>
            <header className="santera-copilot__header">
              <div>
                <span>SANTERA COPILOT · GROUNDED LOCAL AI</span>
                <strong>Ask the loaded recalls, facilities, construction, and CRM signals.</strong>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close Copilot">×</button>
            </header>

            <form className="santera-copilot__form" onSubmit={event => { event.preventDefault(); submit() }}>
              <input
                ref={inputRef}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Who should I call today, and why?"
                aria-label="Ask Santera"
              />
              <button type="submit">Analyze</button>
            </form>

            {!submittedQuery ? (
              <div className="santera-copilot__examples">
                <span>Try asking</span>
                {COPILOT_EXAMPLES.map(example => (
                  <button type="button" key={example} onClick={() => submit(example)}>{example}</button>
                ))}
              </div>
            ) : (
              <div className="santera-copilot__response">
                <div className="santera-copilot__summary">
                  <span>Grounded result</span>
                  <h3>{result.title}</h3>
                  <p>{result.summary}</p>
                  <small>
                    Ranked from {facilities.length.toLocaleString()} facilities, {recalls.length.toLocaleString()} recalls, and {projects.length.toLocaleString()} growth signals loaded in this session.
                  </small>
                </div>

                <div className="santera-copilot__results">
                  {result.items.length ? result.items.map((item, index) => (
                    <button type="button" key={`${item.type}-${item.id || item.title}-${index}`} onClick={() => openItem(item)}>
                      <b>{index + 1}</b>
                      <span>
                        <strong>{item.title}</strong>
                        <small>{item.subtitle}</small>
                      </span>
                      {Number.isFinite(item.score) && <em>{item.score}</em>}
                    </button>
                  )) : (
                    <div className="santera-copilot__empty">
                      No matching Santera records were found. Try a broader company, state, industry, recall, or construction query.
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  )
}
