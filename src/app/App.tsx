import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './AppShell'
import { Landing } from '@/landing/Landing'
import { HomePage } from '@/features/HomePage'
import { ComponentsPage } from '@/features/ComponentsPage'
import { CreatePage, TemplatesPage } from '@/features/TemplatePages'
import { ComponentWorkspace } from '@/features/ComponentWorkspace'
import { ImportPage } from '@/features/ImportPage'
import { SettingsPage } from '@/features/SettingsPage'
import { SamplesPage, SampleWorkspace } from '@/features/SamplePages'
import { AboutPage, PrivacyPage, TermsPage } from '@/landing/InfoPages'
import { ProjectsPage } from '@/features/ProjectsPage'
import { StudioPage } from '@/features/studio/StudioPage'
import { NotFound } from '@/features/NotFound'

export function App() {
  return (
    <Routes>
      <Route index element={<Landing />} />
      <Route path="about" element={<AboutPage />} />
      <Route path="privacy" element={<PrivacyPage />} />
      <Route path="terms" element={<TermsPage />} />
      <Route path="app" element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="design-system" element={<StudioPage />} />
        <Route path="design-system/:section" element={<StudioPage />} />
        <Route path="components" element={<ComponentsPage />} />
        <Route path="components/:id/*" element={<ComponentWorkspace />} />
        <Route path="samples" element={<SamplesPage />} />
        <Route path="samples/:id/*" element={<SampleWorkspace />} />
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
