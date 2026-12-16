import { AppShell } from '../components/layout/AppShell'
import { OpenTasksDashboardSection } from '../components/sections/OpenTasksDashboardSection'

export function OpenTasksDashboardPage() {
  return (
    <AppShell variant="main" maxWidth="wide">
      <div className="desktop-density-page-head mb-4 text-right">
        <span className="section-eyebrow">ניהול תפוקה</span>
        <h1 className="desktop-density-title font-display text-headline-lg text-on-surface">משימות פתוחות</h1>
        <p className="mt-2 font-body-md text-secondary">
          עומס, פילוח ורשימת עבודה — לפי מקור, אחראי, לייבל וגיל
        </p>
      </div>
      <OpenTasksDashboardSection />
    </AppShell>
  )
}
