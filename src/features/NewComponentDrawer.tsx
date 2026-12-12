import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Drawer } from '@/components/ui/overlays'
import { TextField } from '@/components/ui/fields'
import { useLibrary } from '@/app/store'
import { blankTemplate, createFromTemplate, customTemplate, findTemplate } from '@/schema/templates'
import { slugify } from '@/schema/component'

export function NewComponentDrawer({ templateId, onClose }: { templateId: string | null; onClose: () => void }) {
  const { components, save, toast } = useLibrary()
  const nav = useNavigate()
  const tpl = templateId ? findTemplate(templateId) : undefined
  const label = tpl?.name ?? (templateId === 'custom' ? customTemplate.name : blankTemplate.name)
  const [name, setName] = useState('')
  const [id, setId] = useState('')
  const [idTouched, setIdTouched] = useState(false)
  const [category, setCategory] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!templateId) return
    setName(tpl?.name ?? '')
    setId('')
    setIdTouched(false)
    setCategory(tpl?.category ?? '')
  }, [templateId, tpl])

  const ids = components.map((c) => c.id)
  const effectiveId = idTouched ? id : slugify(name)
  const idTaken = ids.includes(effectiveId)
  const nameErr = name.trim() ? undefined : 'Give the component a name.'
  const idErr = !effectiveId ? 'An ID is required.' : idTaken ? `A component with ID “${effectiveId}” already exists.` : undefined

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (nameErr || idErr || !templateId) return
    setBusy(true)
    try {
      const c = createFromTemplate(templateId, ids)
      c.id = effectiveId; c.name = name.trim(); c.category = category.trim()
      await save(c)
      onClose()
      nav(`/app/components/${c.id}/edit/identity`)
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally { setBusy(false) }
  }

  return (
    <Drawer open={!!templateId} onClose={onClose} narrow title={`New ${label.toLowerCase()}`}
      description={tpl ? `Starts with ${tpl.anatomy.length} anatomy parts, ${tpl.states.length} states and ${tpl.properties.length} property names. Rename, remove or extend any of them.` : 'Starts empty. You add only what the component needs.'}
      footer={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form="new-component-form" className="btn btn-primary" disabled={busy}>Create component</button>
      </>}>
      <form id="new-component-form" onSubmit={create} className="flex flex-col gap-5 p-6" noValidate>
        <TextField label="Component name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus error={name !== '' || idTouched ? nameErr : undefined} />
        <TextField label="Component ID" value={effectiveId} onChange={(e) => { setIdTouched(true); setId(slugify(e.target.value)) }}
          hint="Lowercase, stable identifier used in exports and relationships." error={idErr && (name || idTouched) ? idErr : undefined} />
        <TextField label="Category" value={category} onChange={(e) => setCategory(e.target.value)} hint="Optional. For example Forms, Navigation, Feedback." />
      </form>
    </Drawer>
  )
}
