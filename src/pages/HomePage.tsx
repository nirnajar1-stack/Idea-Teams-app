import { AppShell } from '../components/layout/AppShell'
import { LinkedBoardsSection } from '../components/sections/LinkedBoardsSection'
import { OpenTasksDashboardSection } from '../components/sections/OpenTasksDashboardSection'
import { RecentIdeasSection } from '../components/sections/RecentIdeasSection'
import { StatsBentoSection } from '../components/sections/StatsBentoSection'
import { TodayFocusSection } from '../components/sections/TodayFocusSection'
import { WelcomeHero } from '../components/sections/WelcomeHero'
import { usePermissions } from '../context/PermissionsContext'

export function HomePage() {
  const { canViewPage } = usePermissions()
  const showOpenTasks = canViewPage('page.openTasks', true)

  return (
    <AppShell variant="main" maxWidth="wide">
      <WelcomeHero />
      <TodayFocusSection />
      {showOpenTasks && <OpenTasksDashboardSection variant="home" />}
      <LinkedBoardsSection />
      <StatsBentoSection />
      <RecentIdeasSection />
    </AppShell>
  )
}
