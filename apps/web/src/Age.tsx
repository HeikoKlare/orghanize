import { formatAge } from '@orghanize/core';
import { useState } from 'react';
import styles from './Age.module.css';
import { formatExactDate } from './exact-date.ts';

/** An age that shows its exact date on hover, tap or click. */
export function Age({ since, now }: { since: Date; now: Date }) {
  const [expanded, setExpanded] = useState(false);
  const date = formatExactDate(since);
  return (
    <>
      <button
        type="button"
        className={styles.age}
        title={date}
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(!expanded);
        }}
      >
        {formatAge(since, now)}
      </button>
      {expanded && <div className={styles.date}>{date}</div>}
    </>
  );
}
