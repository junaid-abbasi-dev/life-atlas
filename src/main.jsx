import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { HashRouter } from 'react-router-dom'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Hash URLs stay on /life-atlas/ so GitHub Pages can return 200. */}
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
