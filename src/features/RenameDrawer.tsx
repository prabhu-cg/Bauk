import { useEffect, useState } from 'react'
import { Drawer } from '@/components/ui/overlays'
import { TextField } from '@/components/ui/fields'
import { useLibrary } from '@/app/store'
import { slugify, type Component } from '@/schema/component'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

export function RenameDrawer({ component, onClose }: { component: Component | null; onClose: () => void }) {
  const { components, rename, toast } = useLibrary()
  const nav = useNavigate()
  const params = useParams()
  const loc = useLocation()
  const [name, setName] = useState('')
  const [id, setId] = useState('')
  useEffect(() => { if (component) { setName(component.name); setId(component.id) } }, [component])
  const clash = !!component && id !== component.id && components.some((c) => c.id === id)
  const err = !name.trim() ? 'Name is required.' : !id ? 'ID is required.' : clash ? `ID “${id}” is already used.` : undefined

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!component || err) return
    try {
      await rename(component.id, { ...component, name: name.trim(), id })
      toast('Renamed.')
      if (params.id === component.id && id !== component.id) nav(`/app/components/${id}/${loc.pathname.split('/').slice(4).join('/')}`.replace(/\/$/, ''), { replace: true })
      onClose()
    } catch (e2) { toast((e2 as Error).message, 'error') }
  }

  return (
    <Drawer open={!!component} onClose={onClose} narrow title="Rename component" description="Changing the ID updates this component's address and exports. Other components that reference the old ID are not changed."
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" type="submit" form="rename-form" disabled={!!err}>Save name</button></>}>
      <form id="rename-form" onSubmit={submit} className="flex flex-col gap-5 p-6">
        <TextField label="Component name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <TextField label="Component ID" value={id} onChange={(e) => setId(slugify(e.target.value))} error={clash ? err : undefined} />
      </form>
    </Drawer>
  )
}
