import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './styles/index.css'
import { App } from './app/App'
import { LibraryProvider } from './app/store'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <LibraryProvider>
        <App />
      </LibraryProvider>
    </HashRouter>
  </StrictMode>,
)
