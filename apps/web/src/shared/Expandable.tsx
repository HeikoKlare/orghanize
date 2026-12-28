import { AnchoredOverlay } from '@primer/react';
import { useEffect, useState, type ReactNode } from 'react';
import styles from './Expandable.module.css';

interface Props {
  details: string;
  /** Shows the details above the page instead of below the text, so that nothing moves. */
  floating?: boolean;
  children: ReactNode;
}

/** A short text that shows its details on hover, tap or click. */
export function Expandable({ details, floating = false, children }: Props) {
  const [expanded, setExpanded] = useState(false);
  const button = {
    type: 'button',
    className: styles.button,
    title: details,
    'aria-expanded': expanded,
  } as const;
  const close = () => {
    setExpanded(false);
  };
  useCloseOnScroll(floating && expanded, setExpanded);

  if (!floating) {
    return (
      <>
        <button
          {...button}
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
  return (
    <AnchoredOverlay
      open={expanded}
      onOpen={() => {
        setExpanded(true);
      }}
      onClose={close}
      // There is nothing to focus in the details, so the keyboard stays on the button.
      focusTrapSettings={{ disabled: true }}
      focusZoneSettings={{ disabled: true }}
      overlayProps={{ role: 'status', preventFocusOnOpen: true, preventFocusOnClose: true }}
      renderAnchor={(anchor) => (
        <button
          {...anchor}
          {...button}
          aria-haspopup={undefined}
          onBlur={({ relatedTarget }) => {
            if (relatedTarget) close();
          }}
        >
          {children}
        </button>
      )}
    >
      <div className={styles.floating}>{details}</div>
    </AnchoredOverlay>
  );
}

/** Floating details do not follow a part of the page that scrolls on its own. */
function useCloseOnScroll(isOpen: boolean, setExpanded: (expanded: boolean) => void) {
  useEffect(() => {
    if (!isOpen) return;
    const onScroll = ({ target }: Event) => {
      if (target !== document) setExpanded(false);
    };
    document.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [isOpen, setExpanded]);
}
