import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useWidth } from '../shared/use-width.ts';
import styles from './ScrollArea.module.css';

/** Lets a table that is wider than the page scroll sideways on its own, also with the keyboard. */
export function ScrollArea({ isTable, children }: { isTable: boolean; children: ReactNode }) {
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
  return (
    <div
      ref={area}
      className={isTable ? styles.area : undefined}

      {...region}
    >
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

  // Browsers centre what is too wide, which hides its start behind the first column, or
  // beyond the edge if that column does not stay in place. Only the table moves, as
  // scrollIntoView could also move the page.
  const cell = target.closest('td, th');
  const firstCell = cell?.parentElement?.firstElementChild;
  if (!cell || !firstCell) return;
  const visibleStart = Math.max(
    firstCell.getBoundingClientRect().right,
    area.getBoundingClientRect().left,
  );
  if (target.getBoundingClientRect().left < visibleStart) {
    area.scrollLeft -= visibleStart - cell.getBoundingClientRect().left;
  }
}
