import { TONES } from '../constants'
import { CheckIcon, ToneIcon } from './icons'
import styles from './ToneSelector.module.css'

export default function ToneSelector({ selectedTone, onSelect }) {
  return (
    <div className={`card-base ${styles.card}`}>
      <h2 className={styles.label} id="tone-label">
        <span className={styles.labelIcon} aria-hidden="true">02</span>
        Elige el tono
      </h2>
      <div className={styles.grid} role="group" aria-labelledby="tone-label">
        {TONES.map((tone) => {
          const isSelected = selectedTone === tone.id
          return (
            <button
              key={tone.id}
              type="button"
              className={`${styles.toneCard} ${isSelected ? styles.active : ''}`}
              onClick={() => onSelect(tone.id)}
              aria-pressed={isSelected}
            >
              <span className={styles.icon} aria-hidden="true">
                <ToneIcon id={tone.id} size={18} />
              </span>
              <span className={styles.nameRow}>
                <span className={styles.name}>{tone.label}</span>
                {isSelected && (
                  <span className={styles.check} aria-hidden="true">
                    <CheckIcon size={13} />
                  </span>
                )}
              </span>
              <span className={styles.desc}>{tone.desc}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
