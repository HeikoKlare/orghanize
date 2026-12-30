import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useWidth } from '../shared/use-width.ts';
import styles from './ScrollArea.module.css';

interface Props {
  isTable: boolean;
  /** Whether the first column stays in place while the others scroll. */
  firstColumnStays: boolean;
  children: ReactNode;
}

/** Lets a table that is wider than the page scroll sideways on its own, also with the keyboard. */
export function ScrollArea({ isTable, firstColumnStays, children }: Props) {
  const area = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const width = useWidth(area);
  useLayoutEffect(() => {
    if (area.current) setScrolls(area.current.scrollWidth > area.current.clientWidth);
  }, [width, children]);
  useEffect(() => {
    const element = area.current;
    element?.addEventListener('focusin', showCompletely);
    return () => element?.removeEventListener('focusin', showCompletely);
  }, []);
  const region = scrolls && {
    role: 'region',
    'aria-label': 'Table of pull requests, scrolls sideways',
    tabIndex: 0,
  };
  const classNames = [isTable && styles.area, firstColumnStays && styles.firstColumnStays]
    .filter(Boolean)
    .join(' ');
  return (
    <div ref={area} className={classNames || undefined} {...region}>
      {children}
    </div>
  );
}

/**
 * Browsers do not scroll to what is partly visible already. Leaves out clicks, which must not
 * move their target away, and the first column, which may stay in place.
 */
function showCompletely({ target, currentTarget: area }: FocusEvent) {
  if (!(target instanceof Element && area instanceof Element)) return;
  if (!target.matches(':is(td, th):not(:first-child) :focus-visible')) return;
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });

  // Browsers centre what is too wide, which hides its start behind the first column, or beyond the
  // edge if that column scrolls away. Only the table moves, as scrollIntoView could also move the
  // page.
  const cell = target.closest('td, th');
  const firstCell = cell?.parentElement?.firstElementChild;
  if (!cell || !firstCell) return;
  const visibleFrom = Math.max(
    area.getBoundingClientRect().left,
    firstCell.getBoundingClientRect().right,
  );
  if (target.getBoundingClientRect().left < visibleFrom) {
    area.scrollLeft -= visibleFrom - cell.getBoundingClientRect().left;
  }
}
