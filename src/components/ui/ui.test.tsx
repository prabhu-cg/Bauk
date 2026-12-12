import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Tabs } from './Tabs'
import { ConfirmDialog, Menu, Tooltip } from './overlays'
import { TextField, LinesField } from './fields'
import { StatusBadge } from './badges'

describe('Tabs', () => {
  function Demo() {
    const [v, setV] = useState<'a' | 'b' | 'c'>('a')
    return <Tabs label="Demo" value={v} onChange={setV} tabs={[{ id: 'a', label: 'One' }, { id: 'b', label: 'Two' }, { id: 'c', label: 'Three' }]}>panel-{v}</Tabs>
  }
  it('supports arrow-key navigation with roving tabindex', async () => {
    const u = userEvent.setup()
    render(<Demo />)
    const [one, two] = screen.getAllByRole('tab')
    expect(one).toHaveAttribute('aria-selected', 'true')
    expect(two).toHaveAttribute('tabindex', '-1')
    one.focus()
    await u.keyboard('{ArrowRight}')
    expect(two).toHaveAttribute('aria-selected', 'true')
    expect(two).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('panel-b')
    await u.keyboard('{End}')
    expect(screen.getByRole('tab', { name: 'Three' })).toHaveFocus()
  })
})

describe('Menu', () => {
  it('opens with keyboard, navigates, selects, and returns focus', async () => {
    const u = userEvent.setup()
    const a = vi.fn(), b = vi.fn()
    render(<Menu label="Actions" items={[{ label: 'First', onSelect: a }, { label: 'Second', onSelect: b }]} />)
    const btn = screen.getByRole('button', { name: 'Actions' })
    btn.focus()
    await u.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'First' })).toHaveFocus()
    await u.keyboard('{ArrowDown}{Enter}')
    expect(b).toHaveBeenCalled(); expect(a).not.toHaveBeenCalled()
  })
  it('closes on Escape and restores focus to the trigger', async () => {
    const u = userEvent.setup()
    render(<Menu label="Actions" items={[{ label: 'First', onSelect: () => {} }]} />)
    await u.click(screen.getByRole('button', { name: 'Actions' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await u.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('button', { name: 'Actions' })).toHaveFocus()
  })
})

describe('ConfirmDialog', () => {
  it('is a named dialog; confirm and cancel work', async () => {
    const u = userEvent.setup()
    const ok = vi.fn(), cancel = vi.fn()
    render(<ConfirmDialog open onClose={cancel} onConfirm={ok} title="Delete X?" description="Gone forever." />)
    expect(screen.getByRole('dialog', { name: 'Delete X?' })).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(cancel).toHaveBeenCalled()
    await u.click(screen.getByRole('button', { name: 'Delete' }))
    expect(ok).toHaveBeenCalled()
  })
})

describe('Tooltip', () => {
  it('appears on keyboard focus and dismisses with Escape', async () => {
    const u = userEvent.setup()
    render(<Tooltip text="Helpful"><button>Trigger</button></Tooltip>)
    await u.tab()
    expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful')
    await u.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})

describe('Fields', () => {
  it('associates label, hint and error with the input', () => {
    render(<TextField label="Name" hint="Be kind" error="Required" />)
    const input = screen.getByLabelText('Name')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input.getAttribute('aria-describedby')).toMatch(/hint.*err|err.*hint/)
    expect(screen.getByRole('alert')).toHaveTextContent('Required')
  })
  it('LinesField trims empty lines on blur', async () => {
    const u = userEvent.setup()
    const onChange = vi.fn()
    render(<LinesField label="Values" value={['a', '', 'b']} onChange={onChange} />)
    const ta = screen.getByLabelText('Values')
    await u.click(ta); await u.tab()
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b'])
  })
})

describe('StatusBadge', () => {
  it('always shows words, not colour alone', () => {
    render(<><StatusBadge status="provided" /><StatusBadge status="unknown" /><StatusBadge status="not-applicable" /><StatusBadge status="not-provided" /></>)
    for (const t of ['Provided', 'Unknown', 'Not applicable', 'Not provided']) expect(screen.getByText(t)).toBeInTheDocument()
  })
})
