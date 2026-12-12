import { Route, Routes } from 'react-router-dom'
import { AppShell } from './AppShell'
import { HomePage } from '@/features/HomePage'
import { ComponentsPage } from '@/features/ComponentsPage'
import { CreatePage, TemplatesPage } from '@/features/TemplatePages'
import { ComponentPage } from '@/features/ComponentPage'
import { ImportPage } from '@/features/ImportPage'
import { SettingsPage } from '@/features/SettingsPage'
import { NotFound } from '@/features/NotFound'

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="components" element={<ComponentsPage />} />
        <Route path="components/:id" element={<ComponentPage />} />
        <Route path="create" element={<CreatePage />} />
        <Route path="templates" element={<TemplatesPage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
