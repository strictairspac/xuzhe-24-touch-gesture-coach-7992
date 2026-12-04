import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { LibraryRoot } from './library'
import Shell from './Shell'
import Overview from './pages/Overview'
import Records from './pages/Records'
import Workbench from './pages/Workbench'
import Exam from './pages/Exam'
import Handoff from './pages/Handoff'
import { applyTheme, routes } from './core/workspace'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/600.css'
import '@fontsource/ibm-plex-mono/600.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/results.css'

const router = createBrowserRouter([{ element: <Shell />, children: [
  { path: routes[0], element: <Overview /> },
  { path: routes[1], element: <Records /> },
  { path: routes[2], element: <Workbench /> },
  { path: routes[3], element: <Exam /> },
  { path: routes[4], element: <Handoff /> },
  { path: '*', element: <Navigate to="/" replace /> },
] }])

applyTheme()
createRoot(document.getElementById('app')!).render(
  <LibraryRoot><RouterProvider router={router} future={{ v7_startTransition: true }} /></LibraryRoot>
)
