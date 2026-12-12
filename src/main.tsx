import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

type Field = { name: string; type: string; required?: boolean; max?: number; values?: string[] }
type Todo = { id: string; title: string; done: boolean; [key: string]: string | boolean }
type Values = Record<string, string | boolean>
type Override = { label?: string; placeholder?: string; multiline?: boolean; hideInForm?: boolean }

const label = (name: string) => name.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())
const overrides: Record<string, Override> = { title: { label: 'Task', placeholder: 'What needs doing?' }, notes: { multiline: true, placeholder: 'Add a little more detail' }, done: { hideInForm: true } }
async function api(path: string, options: RequestInit = {}) {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(Object.values(data.data || {}).map(x => (x as { message?: string }).message).join(' ') || data.message || 'Request failed')
  return data
}

// The collection metadata drives the controls; pages can supply presentation overrides.
function SchemaForm({ fields, values, onChange, onSubmit, editing, onCancel }: { fields: Field[]; values: Values; onChange: (name: string, value: string | boolean) => void; onSubmit: React.FormEventHandler<HTMLFormElement>; editing: string | null; onCancel: () => void }) {
  return <form onSubmit={onSubmit}><div id="fields">{fields.filter(f => !overrides[f.name]?.hideInForm).map(field => {
    const config = overrides[field.name] || {}
    const common = { name: field.name, required: !!field.required, value: String(values[field.name] ?? ''), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(field.name, e.target.value) }
    let input
    if (field.type === 'select') input = <select {...common}><option value="">Choose…</option>{(field.values || []).map(value => <option key={value} value={value}>{label(value)}</option>)}</select>
    else if (config.multiline) input = <textarea {...common} maxLength={field.max || undefined} placeholder={config.placeholder} />
    else if (field.type === 'bool') input = <input name={field.name} type="checkbox" checked={!!values[field.name]} onChange={e => onChange(field.name, e.target.checked)} />
    else input = <input {...common} type={({ number: 'number', date: 'date', email: 'email', url: 'url' } as Record<string, string>)[field.type] || 'text'} maxLength={field.type === 'text' ? field.max || undefined : undefined} placeholder={config.placeholder} />
    return <label className="field" key={field.name}><span>{config.label || label(field.name)}</span>{input}</label>
  })}</div><div className="actions"><button type="submit">{editing ? 'Save changes' : 'Add task'} <span>→</span></button>{editing && <button type="button" className="quiet" onClick={onCancel}>Cancel editing</button>}</div></form>
}
function SchemaList({ fields, items, onToggle, onEdit, onDelete }: { fields: Field[]; items: Todo[]; onToggle: (item: Todo, done: boolean) => void; onEdit: (item: Todo) => void; onDelete: (item: Todo) => void }) {
  if (!items.length) return <div id="empty">Nothing on your list yet. Add something below.</div>
  return <div>{items.map(item => <article className={'task' + (item.done ? ' done' : '')} key={item.id}>
    <input type="checkbox" checked={item.done} aria-label={`Mark ${item.title} complete`} onChange={e => onToggle(item, e.target.checked)} />
    <div className="task-content"><strong>{item.title}</strong><div className="details">{fields.filter(f => !['title','done'].includes(f.name) && item[f.name]).map(f => <span key={f.name}>{label(f.name)}: {f.type === 'date' ? String(item[f.name]).slice(0, 10) : String(item[f.name])}</span>)}</div></div>
    <button className="row-button" onClick={() => onEdit(item)}>Edit</button><button className="row-button" onClick={() => onDelete(item)}>Delete</button>
  </article>)}</div>
}
function App() {
  const [fields, setFields] = useState<Field[]>([]), [items, setItems] = useState<Todo[]>([]), [values, setValues] = useState<Values>({}), [editing, setEditing] = useState<string | null>(null), [status, setStatus] = useState('')
  const refresh = async () => setItems((await api('/api/collections/todos/records?perPage=200&sort=-id')).items)
  useEffect(() => { (async () => { try { setFields((await api('/api/ui/todos')).fields); await refresh() } catch (e) { setStatus(e instanceof Error ? e.message : 'Request failed') } })() }, [])
  const reset = () => { setEditing(null); setValues({}) }
  const action = async (fn: () => Promise<void>) => { try { setStatus(''); await fn() } catch(e) { setStatus(e instanceof Error ? e.message : 'Request failed') } }
  const submit: React.FormEventHandler<HTMLFormElement> = e => { e.preventDefault(); action(async () => { await api('/api/collections/todos/records' + (editing ? `/${editing}` : ''), {method: editing ? 'PATCH' : 'POST', body: JSON.stringify(values)}); reset(); await refresh() }) }
  return <main><header><div><span className="eyebrow">A LITTLE SPACE FOR YOUR DAY</span><h1>Make room<br/>for what matters<span>.</span></h1><p>A simple list for the things you want to get done.</p></div><div className="mark">✓</div></header><section className="workspace"><div className="section-heading"><div><span className="eyebrow">YOUR TASKS</span><h2>One thing at a time</h2></div><button className="quiet" onClick={() => { if (confirm('Delete all completed tasks?')) action(async () => { const result = await api('/api/actions/clear-completed', {method:'POST'}); reset(); await refresh(); setStatus(`Cleared ${result.deleted} completed task${result.deleted === 1 ? '' : 's'}.`) }) }}>Clear completed</button></div><p id="status" role="status">{status}</p>
    <SchemaList fields={fields} items={items} onToggle={(item, done) => action(async () => { await api(`/api/collections/todos/records/${item.id}`, {method:'PATCH', body:JSON.stringify({done})}); await refresh() })} onEdit={item => { setEditing(item.id); setValues(Object.fromEntries(fields.map(f => [f.name, f.type === 'date' ? String(item[f.name] || '').slice(0,10) : item[f.name]]))); document.querySelector('form')?.scrollIntoView({behavior:'smooth'}) }} onDelete={item => { if (confirm('Delete this task?')) action(async () => { await api(`/api/collections/todos/records/${item.id}`, {method:'DELETE'}); if (editing === item.id) reset(); await refresh() }) }} />
    <div className="form-heading"><h2>{editing ? 'Edit task' : 'Add a task'}</h2><p>Capture it now, come back to it later.</p></div><SchemaForm fields={fields} values={values} editing={editing} onChange={(name, value) => setValues(v => ({...v, [name]:value}))} onSubmit={submit} onCancel={reset}/></section><footer>MADE FOR A LITTLE MORE CLARITY <span>✳</span></footer></main>
}

createRoot(document.getElementById('root')!).render(<App />)
