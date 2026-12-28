import { Button, Select, VisuallyHidden } from '@primer/react';
import type { SortDirection } from '@tanstack/react-table';
import { useId } from 'react';
import styles from './SortControls.module.css';

interface Props {
  columns: { id: string; name: string }[];
  /** The ID of the column that the list is sorted by. */
  sortedBy: string;
  direction: SortDirection;
  onColumnChange: (id: string) => void;
  onReverse: () => void;
}

/** Replaces the column headings for sorting where the list has none. */
export function SortControls({ columns, sortedBy, direction, onColumnChange, onReverse }: Props) {
  const id = useId();
  return (
    <div className={styles.controls}>
      <label htmlFor={id} className={styles.label}>
        Sort by
      </label>
      <Select
        id={id}
        className={styles.field ?? ''}
        value={sortedBy}
        onChange={(event) => {
          onColumnChange(event.target.value);
        }}
      >
        {columns.map(({ id, name }) => (
          <Select.Option key={id} value={id}>
            {name}
          </Select.Option>
        ))}
      </Select>
      <Button onClick={onReverse}>
        <VisuallyHidden>Order:</VisuallyHidden> {direction === 'asc' ? 'Ascending' : 'Descending'}{' '}
        <span aria-hidden="true">{direction === 'asc' ? '↑' : '↓'}</span>
      </Button>
    </div>
  );
}
