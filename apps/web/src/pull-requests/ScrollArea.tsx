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

/** Between the edge and what gets the focus, with room for its outline. */
const largestGap = 8;

/**
 * Browsers do not scroll to what is partly visible already. Leaves out clicks, which must not
 * move their target away, and the first column while it stays in place.
 */
function showCompletely({ target, currentTarget: area }: FocusEvent) {
  if (!(target instanceof Element && area instanceof Element)) return;
  if (!target.matches(':is(td, th) :focus-visible')) return;
  const cell = target.closest('td, th');
  const firstCell = cell?.parentElement?.firstElementChild;
  if (!firstCell) return;
  const firstCellStays = getComputedStyle(firstCell).position === 'sticky';
  if (firstCellStays && cell === firstCell) return;
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });

  // Browsers centre what is too wide, which hides its start. Only the table moves, as
  // scrollIntoView could also move the page.
  const { left, right } = area.getBoundingClientRect();
  const visibleFrom = firstCellStays ? firstCell.getBoundingClientRect().right : left;
  const { left: start, width } = target.getBoundingClientRect();
  if (start >= visibleFrom) return;
  const room = right - visibleFrom - width;
  // What just fits must not lose its end to the gap.
  const gap = room > 0 ? Math.min(largestGap, room / 2) : largestGap;
  area.scrollLeft -= visibleFrom + gap - start;
}
