import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthContext'
import { ThemeProvider } from './theme/ThemeContext'
import { AppLayout } from './layout/AppLayout'
import { AuthScreen } from './pages/AuthScreen'
import { ProjectsPage } from './pages/ProjectsPage'
import { ProjectPage } from './pages/ProjectPage'
import { TopicChatPage } from './pages/TopicChatPage'
import { ArtifactPage } from './pages/ArtifactPage'
import { CourseSettings } from './pages/CourseSettings'
import { ProfilePage } from './pages/ProfilePage'
import './index.css'
import './layout.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthScreen />} />

          {/* Ekrany z panelem dzisiejszych celow po prawej */}
          <Route element={<AppLayout />}>
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:projectId" element={<ProjectPage />} />
          </Route>

          {/* Profil i ustawienia kursu bez listy celow - zajmuja cala szerokosc */}
          <Route element={<AppLayout withPanel={false} />}>
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/projects/:projectId/settings" element={<CourseSettings />} />
          </Route>

          {/* Czat jest osobnym, pelnoekranowym widokiem - bez naglowka i nawigacji */}
          <Route path="/projects/:projectId/topics/:topicId" element={<TopicChatPage />} />

          {/* Notatka, quiz albo zadanie otwarte z panelu obok czatu */}
          <Route
            path="/projects/:projectId/topics/:topicId/artifacts/:artifactId"
            element={<ArtifactPage />}
          />

          <Route path="*" element={<Navigate to="/projects" replace />} />
        </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
)
