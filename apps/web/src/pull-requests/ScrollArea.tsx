import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useWidth } from '../shared/use-width.ts';
import styles from './ScrollArea.module.css';

interface Props {
  isTable: boolean;
  /** Whether the first column stays in place while the others scroll, if there is room for it. */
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
    element?.addEventListener('focusin', showStart);
    return () => element?.removeEventListener('focusin', showStart);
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
 * Browsers do not scroll to what is partly visible already, and centre what is too wide, which
 * hides its start. Leaves out clicks, which must not move their target away.
 */
function showStart({ target, currentTarget: area }: FocusEvent) {
  if (!(target instanceof Element && area instanceof Element)) return;
  if (!target.matches(':is(td, th) :focus-visible')) return;
  const { left, right } = target.getBoundingClientRect();
  const visible = area.getBoundingClientRect();
  const visibleFrom = visible.left + parseFloat(getComputedStyle(area).scrollPaddingLeft);
  if (left >= visibleFrom && right <= visible.right) return;
  target.scrollIntoView({ block: 'nearest', inline: 'start' });
}
