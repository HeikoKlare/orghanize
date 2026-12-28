import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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
  const region = scrolls && {
    role: 'region',
    'aria-label': 'Table of pull requests, scrolls sideways',
    tabIndex: 0,
  };
  return (
    <div ref={area} className={isTable ? styles.area : undefined} {...region}>
      {children}
    </div>
  );
}
