import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { StatsProvider } from '../stats/StatsContext'
import { Sidebar } from './Sidebar'
import { GoalsPanel } from './GoalsPanel'

type Props = {
  // Profil i ustawienia kursu nie potrzebuja listy celow obok - maja wlasna
  // tresc na calej szerokosci.
  withPanel?: boolean
}

// Bez gornego naglowka: marka, nawigacja i licznik XP siedza w pasku bocznym,
// zeby tresc zaczynala sie od razu od tytulu strony.
export function AppLayout({ withPanel = true }: Props) {
  const { user, loading } = useAuth()

  if (loading) {
    return <p className="center-note">Ładowanie…</p>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <StatsProvider>
      <div className={withPanel ? 'app-layout' : 'app-layout app-layout--wide'}>
        <Sidebar />
        <Outlet />
        {withPanel && <GoalsPanel />}
      </div>
    </StatsProvider>
  )
}
