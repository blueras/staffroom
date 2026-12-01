import { PageHeading } from '../../ui/Heading'
import { useSettingsStore } from '../settings/settingsStore'
import styles from './HomePage.module.css'

export function HomePage() {
  const firstName = useSettingsStore((s) => s.settings.firstName)

  return (
    <section aria-labelledby="home-heading">
      <PageHeading>
        <span id="home-heading">{firstName ? `Hello, ${firstName}` : 'Hello, Staffroom'}</span>
      </PageHeading>
      <p className={styles.lead}>Your planning, resources, presenting and admin, all in one place. More is on the way.</p>
      {!firstName && (
        <p>
          Start by telling Staffroom a little about you in <a href="#/settings">Settings</a>.
        </p>
      )}
      <p className={styles.caption}>Version {__APP_VERSION__}</p>
    </section>
  )
}
