import { MailIcon } from './icons'
import styles from './Header.module.css'

export default function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.logoMark} aria-hidden="true">
          <MailIcon size={22} />
        </div>
        <div>
          <h1 className={styles.logoText}>Lettercraft</h1>
          <p className={styles.tagline}>Correos que conectan.</p>
        </div>
      </div>
    </header>
  )
}
