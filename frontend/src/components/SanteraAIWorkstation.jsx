import { useEffect, useMemo, useState } from 'react'
import { runCopilotQuery } from '../lib/copilotEngine'
import './WorkplacePages.css'

async function api(url, options) { const response = await fetch(url, options); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || 'Request failed'); return data }
const post = body => api('/api/ai-workstation', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

export default function SanteraAIWorkstation({ facilities = [], recalls = [], projects = [], onNavigate }) {
  const [data, setData] = useState({ workspaces: [], members: [], messages: [], users: [], integrations: [] })
  const [workspaceId, setWorkspaceId] = useState('ai_workspace_startkleen')
  const [query, setQuery] = useState('')
  const [memberId, setMemberId] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function load(nextId = workspaceId) {
    try { setData(await api(`/api/ai-workstation?workspace_id=${encodeURIComponent(nextId)}`)); setMessage('') } catch (error) { setMessage(error.message) }
  }
  useEffect(() => { load(workspaceId) }, [workspaceId])

  const workspace = data.workspaces.find(item => item.id === workspaceId) || data.workspaces[0]
  const availableUsers = data.users.filter(user => !data.members.some(member => member.user_id === user.id))
  const connected = data.integrations.filter(item => /connected|active/i.test(item.status || ''))
  const lastResult = useMemo(() => runCopilotQuery({ query, facilities, recalls, projects }), [facilities, projects, query, recalls])

  async function ask(event) {
    event.preventDefault(); if (!query.trim()) return; setBusy(true)
    try {
      await post({ action: 'post_message', workspaceId, authorName: 'Travis Blevins', messageType: 'user', body: query })
      const sourceContext = `${facilities.length} facilities · ${recalls.length} recalls · ${projects.length} growth signals`
      await post({ action: 'post_message', workspaceId, authorName: 'Santera AI', messageType: 'assistant', body: `${lastResult.title}\n\n${lastResult.summary}`, sourceContext })
      setQuery(''); await load()
    } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  async function addMember() {
    if (!memberId) return; setBusy(true)
    try { await post({ action: 'add_member', workspaceId, userId: memberId }); setMemberId(''); await load() } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  return <section className="workplace-page ai-workstation">
    <header className="workplace-hero ai-workstation__hero"><div><p className="gold-eyebrow">SANTERA AI · SHARED WORKSTATION</p><h2>Company intelligence where people and verified work meet.</h2><p>Collaborate around facilities, recalls, sanitation, growth intelligence, and assigned work. Santera AI stays grounded in loaded company records and clearly labels connected-provider readiness.</p></div><div className="ai-orb"><span>AI</span><strong>SANTERA</strong><small>Work intelligence</small></div></header>
    {message && <div className="workplace-message">{message}</div>}
    <section className="workplace-metrics"><article><span>Grounded facilities</span><strong>{facilities.length.toLocaleString()}</strong><small>Current company context</small></article><article><span>Workspace members</span><strong>{data.members.length}</strong><small>Shared participants</small></article><article><span>Saved discussion</span><strong>{data.messages.length}</strong><small>D1-backed history</small></article><article><span>Connected providers</span><strong>{connected.length}</strong><small>Microsoft / Apple readiness</small></article></section>
    <div className="workplace-grid ai-layout">
      <aside className="workplace-panel ai-sidebar"><div className="workplace-heading"><div><p className="gold-eyebrow">WORKSPACES</p><h3>Company rooms</h3></div></div>{data.workspaces.map(item => <button key={item.id} className={workspaceId === item.id ? 'active' : ''} onClick={() => setWorkspaceId(item.id)}><strong>{item.name}</strong><small>{item.purpose || 'Shared work intelligence'}</small></button>)}<div className="member-control"><p className="gold-eyebrow">ADD COLLEAGUE</p><select value={memberId} onChange={event => setMemberId(event.target.value)}><option value="">Select organization user</option>{availableUsers.map(user => <option key={user.id} value={user.id}>{user.name} · {user.department}</option>)}</select><button disabled={!memberId || busy} onClick={addMember}>Join workspace</button></div><button className="provider-link" onClick={() => onNavigate?.('integrations')}>Manage Microsoft + Apple connections</button></aside>
      <main className="workplace-panel ai-conversation"><div className="workplace-heading"><div><p className="gold-eyebrow">{workspace?.name || 'WORK INTELLIGENCE'}</p><h3>Shared analysis</h3></div><span>{data.members.length} members</span></div><div className="ai-members">{data.members.map(member => <span key={member.id}>{member.name || 'Team member'} · {member.role}</span>)}{!data.members.length && <span>Add organization users to make this a shared workstation.</span>}</div><div className="ai-thread">{data.messages.map(item => <article key={item.id} className={item.message_type === 'assistant' ? 'assistant' : ''}><div>{item.message_type === 'assistant' ? 'AI' : String(item.author_name || '?').slice(0,2).toUpperCase()}</div><section><header><strong>{item.author_name}</strong><time>{new Date(item.created_at).toLocaleString()}</time></header><p>{item.body}</p>{item.source_context && <small>Grounded in {item.source_context}</small>}</section></article>)}{!data.messages.length && <div className="ai-welcome"><strong>Start with a work question.</strong><span>Try: “Which facilities should our sales and sanitation teams prioritize this week?”</span></div>}</div><form className="ai-composer" onSubmit={ask}><textarea value={query} onChange={event => setQuery(event.target.value)} placeholder="Ask Santera AI about work, facilities, risk, growth, or priorities…"/><div><span>Answers use the records loaded in this Santera session.</span><button disabled={busy || !query.trim()}>{busy ? 'Analyzing…' : 'Analyze + share'}</button></div></form></main>
      <aside className="workplace-panel ai-context"><div className="workplace-heading"><div><p className="gold-eyebrow">LIVE CONTEXT</p><h3>Ready to reason over</h3></div></div>{[['FDA / USDA recalls',recalls.length],['Construction signals',projects.length],['Facility records',facilities.length]].map(([label,value])=><div className="context-row" key={label}><span>{label}</span><strong>{value.toLocaleString()}</strong></div>)}<div className="connection-stack"><p className="gold-eyebrow">LAUNCH READINESS</p>{['Outlook Calendar','Microsoft Planner / To Do','Teams','SharePoint / OneDrive','Apple Calendar'].map(name=><div key={name}><span>{name}</span><em>{connected.some(item => String(item.display_name).includes(name.split(' ')[0])) ? 'Connected' : name === 'Apple Calendar' ? 'ICS ready' : 'Awaiting connection'}</em></div>)}</div><button onClick={() => onNavigate?.('planner')}>Open delegated Planner</button></aside>
    </div>
  </section>
}
