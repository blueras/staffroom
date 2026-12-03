import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import styles from './App.module.css'
import { UpdatePrompt } from './UpdatePrompt'
import { useHashRoute, type Route } from './useHashRoute'
import { TodayPage } from '../features/today/TodayPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { useSettingsStore } from '../features/settings/settingsStore'
import { ThemeApplier } from '../features/themes/ThemeApplier'
import { useThemeStore } from '../features/themes/themeStore'
import { BackupBanner } from '../sync/BackupBanner'
import { PlannerPage } from '../features/planner/PlannerPage'
import { usePlannerStore } from '../features/planner/plannerStore'
import { useAiStore } from '../ai/aiStore'
import { useLibraryStore } from '../features/library/libraryStore'
import { BoardPage } from '../features/present/BoardPage'
import { useBriefNotifications } from '../features/brief/useBriefNotifications'
import { useBackupStore } from '../sync/backupStore'
import { useSpecStore } from '../features/specs/specStore'
import { useAssessStore } from '../features/assess/assessStore'
import { CommandPalette } from './CommandPalette'

const CreatePage = lazy(() => import('../features/create/CreatePage').then((m) => ({ default: m.CreatePage })))
const CurriculumPage = lazy(() => import('../features/curriculum/CurriculumPage').then((m) => ({ default: m.CurriculumPage })))
const AssessPage = lazy(() => import('../features/assess/AssessPage').then((m) => ({ default: m.AssessPage })))
const ReportPage = lazy(() => import('../features/assess/ReportPage').then((m) => ({ default: m.ReportPage })))
const SpecsPage = lazy(() => import('../features/specs/SpecsPage').then((m) => ({ default: m.SpecsPage })))
const LibraryPage = lazy(() => import('../features/library/LibraryPage').then((m) => ({ default: m.LibraryPage })))
const PresenterPage = lazy(() => import('../features/present/PresenterPage').then((m) => ({ default: m.PresenterPage })))
const EmergencyPage = lazy(() => import('../features/emergency/EmergencyPage').then((m) => ({ default: m.EmergencyPage })))
const FeedbackPage = lazy(() => import('../features/feedback/FeedbackPage').then((m) => ({ default: m.FeedbackPage })))
const ThemesPage = lazy(() => import('../features/themes/ThemesPage').then((m) => ({ default: m.ThemesPage })))
const SetupWizard = lazy(() => import('../features/setup/SetupWizard').then((m) => ({ default: m.SetupWizard })))
const CalendarPage = lazy(() => import('../features/planner/CalendarPage').then((m) => ({ default: m.CalendarPage })))
const TimetablePage = lazy(() => import('../features/planner/TimetablePage').then((m) => ({ default: m.TimetablePage })))

/** Grouped sidebar. Create from spec and Specifications live inside Curriculum. */
const NAV: { group?: string; items: { route: Route; label: string }[] }[] = [
  { items: [{ route: 'today', label: 'Today' }] },
  {
    group: 'Plan',
    items: [
      { route: 'planner', label: 'Planner' },
      { route: 'timetable', label: 'Timetable' },
      { route: 'calendar', label: 'School calendar' },
    ],
  },
  {
    group: 'Teach',
    items: [
      { route: 'curriculum', label: 'Curriculum' },
      { route: 'library', label: 'Library' },
      { route: 'assess', label: 'Assessments' },
      { route: 'emergency', label: 'Emergency lesson' },
      { route: 'feedback', label: 'Class feedback' },
    ],
  },
  {
    group: 'You',
    items: [
      { route: 'themes', label: 'Themes' },
      { route: 'settings', label: 'Settings' },
    ],
  },
]

/** Pages that light up a sidebar item even though they aren't in it. */
const NAV_PARENT: Partial<Record<Route, Route>> = { create: 'curriculum', specs: 'curriculum', report: 'assess', present: 'library' }

export function App() {
  const route = useHashRoute()
  const [palette, setPalette] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const status = useSettingsStore((s) => s.status)
  const load = useSettingsStore((s) => s.load)
  const loadThemes = useThemeStore((s) => s.load)
  const initBackup = useBackupStore((s) => s.init)
  const loadPlanner = usePlannerStore((s) => s.load)
  useBriefNotifications(status === 'ready' && route !== 'board')

  useEffect(() => {
    // The pupil view needs nothing from storage: everything it shows comes from the presenter.
    if (window.location.hash.startsWith('#/board')) return
    void load().then(() => {
      const { status: loaded, settings } = useSettingsStore.getState()
      if (loaded !== 'ready') return
      // A brand-new user (nothing saved yet) starts with the setup wizard.
      if (!settings.setupComplete && !settings.updatedAt) window.location.hash = '#/setup'
      void loadThemes()
      void loadPlanner()
      void useAiStore.getState().load()
      void useLibraryStore.getState().load()
      void useSpecStore.getState().load()
      void useAssessStore.getState().load()
      void initBackup()
    })
  }, [load, loadThemes, loadPlanner, initBackup])

  const pages: Record<Route, () => ReactNode> = {
    today: () => <TodayPage />,
    setup: () => <SetupWizard />,
    planner: () => <PlannerPage />,
    timetable: () => <TimetablePage />,
    calendar: () => <CalendarPage />,
    library: () => <LibraryPage />,
    create: () => <CreatePage />,
    specs: () => <SpecsPage />,
    curriculum: () => <CurriculumPage />,
    assess: () => <AssessPage />,
    report: () => <ReportPage />,
    emergency: () => <EmergencyPage />,
    feedback: () => <FeedbackPage />,
    present: () => <PresenterPage />,
    board: () => <BoardPage />,
    themes: () => <ThemesPage />,
    settings: () => <SettingsPage />,
  }
  const page = pages[route]()

  // The pupil view and presenter view are full-screen: no menus, banners or app chrome.
  if (route === 'board') return <BoardPage />
  if (route === 'present') {
    return (
      <>
        {status === 'ready' && <ThemeApplier />}
        <main>
          <Suspense fallback={<p role="status">Loading…</p>}>{status === 'ready' ? page : <p role="status">Loading…</p>}</Suspense>
        </main>
      </>
    )
  }

  return (
    <div className={styles.shell}>
      <nav className={styles.sidebar} aria-label="Main">
        <p className={styles.brand}>
          <span className={styles.brandDot} aria-hidden="true" />
          Staffroom
        </p>
        <button type="button" className={styles.searchButton} onClick={() => setPalette(true)}>
          Search <kbd>Ctrl K</kbd>
        </button>
        {NAV.map((g, gi) => (
          <div key={gi} className={styles.navGroup}>
            {g.group && <p className={styles.navGroupLabel}>{g.group}</p>}
            <ul className={styles.navList}>
              {g.items.map((item) => (
                <li key={item.route}>
                  <a
                    className={styles.navLink}
                    href={`#/${item.route}`}
                    aria-current={(NAV_PARENT[route] ?? route) === item.route ? 'page' : undefined}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <main className={styles.main}>
        {status === 'loading' && <p role="status">Loading…</p>}
        {status === 'error' && (
          <p role="alert" className={styles.error}>
            ! Staffroom couldn't open its storage. If you're in a private or guest window, open it in a normal
            window instead.
          </p>
        )}
        {status === 'ready' && route !== 'setup' && <BackupBanner />}
        <Suspense fallback={<p role="status">Loading…</p>}>{status === 'ready' && page}</Suspense>
      </main>
      {status === 'ready' && <ThemeApplier />}
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      <UpdatePrompt />
    </div>
  )
}
