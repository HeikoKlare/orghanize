import { Button, Label, NavList } from '@primer/react';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import styles from './Navigation.module.css';

/** The side panel's entries. On a phone, a button opens and closes them as a menu. */
export function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !isOpen) return;
    setIsOpen(false);
    menuButton.current?.focus();
  };
  return (
    <div className={styles.navigation}>
      <Button
        ref={menuButton}
        className={styles.button}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
        onKeyDown={closeOnEscape}
      >
        Menu
      </Button>
      <NavList
        id={id}
        aria-label="Pages"
        className={styles.entries}
        data-open={isOpen}
        onKeyDown={closeOnEscape}
      >
        <NavList.Item
          href="#overview"
          aria-current="page"
          onClick={() => {
            setIsOpen(false);
          }}
        >
          Overview
        </NavList.Item>
        <LaterItem name="Notifications" />
        <LaterItem name="Configuration" />
      </NavList>
    </div>
  );
}

/** A page that does not exist yet. The keyboard skips it, screen readers still announce it. */
function LaterItem({ name }: { name: string }) {
  return (
    <NavList.Item role="link" aria-disabled="true" tabIndex={-1} className={styles.later}>
      {name}
      <NavList.TrailingVisual>
        {/* Separates the words, as nothing else in the text does. */}{' '}
        <Label variant="secondary">Later</Label>
      </NavList.TrailingVisual>
    </NavList.Item>
  );
}
