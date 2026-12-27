import { useState, type ReactNode } from 'react';
import styles from './Expandable.module.css';

/** A short text that shows its details on hover, tap or click. */
export function Expandable({ details, children }: { details: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.button}
        title={details}
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(!expanded);
        }}
      >
        {children}
      </button>
      {expanded && <div className={styles.details}>{details}</div>}
    </>
  );
}
