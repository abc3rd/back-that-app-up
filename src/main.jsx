import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { sovereign } from '@/api/sovereignClient'

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

sovereign.analytics.track({ eventName: 'app_opened' })