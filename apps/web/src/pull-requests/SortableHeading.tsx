import type { SortDirection } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import styles from './SortableHeading.module.css';

interface Props {
  /** `false` if the table is sorted by another column. */
  direction: SortDirection | false;
  onSort: ((event: unknown) => void) | undefined;
  children: ReactNode;
}

const ariaSort = { asc: 'ascending', desc: 'descending' } as const;

/** A column heading that sorts the table, and reverses the order when used again. */
export function SortableHeading({ direction, onSort, children }: Props) {
  return (
    <th aria-sort={direction ? ariaSort[direction] : undefined}>
      <button type="button" className={styles.button} onClick={onSort}>
        {children}
        <span className={styles.arrow} aria-hidden="true">
          {direction === 'asc' && '↑'}
          {direction === 'desc' && '↓'}
        </span>
      </button>
    </th>
  );
}
