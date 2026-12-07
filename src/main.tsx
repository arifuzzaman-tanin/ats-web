import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { registerSyncfusionLicense } from './config/syncfusion'
import '@syncfusion/ej2-fluent2-theme/styles/document-editor/index.css'
import '@syncfusion/ej2-fluent2-theme/styles/document-editor-container/index.css'
import './styles/main.scss'

registerSyncfusionLicense()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
