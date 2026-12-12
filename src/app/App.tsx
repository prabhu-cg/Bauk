import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './AppShell'
import { Landing } from '@/landing/Landing'
import { HomePage } from '@/features/HomePage'
import { ComponentsPage } from '@/features/ComponentsPage'
import { CreatePage, TemplatesPage } from '@/features/TemplatePages'
import { ComponentWorkspace } from '@/features/ComponentWorkspace'
import { ImportPage } from '@/features/ImportPage'
import { SettingsPage } from '@/features/SettingsPage'
import { NotFound } from '@/features/NotFound'

export function App() {
  return (
    <Routes>
      <Route index element={<Landing />} />
      <Route path="app" element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="components" element={<ComponentsPage />} />
        <Route path="components/:id/*" element={<ComponentWorkspace />} />
        <Route path="create" element={<CreatePage />} />
        <Route path="templates" element={<TemplatesPage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  )
}
