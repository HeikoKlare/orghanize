import { AnchoredOverlay } from '@primer/react';
import { useRef, useState, type ReactNode } from 'react';
import styles from './TextWithDetails.module.css';

interface Props {
  details: string;
  children: ReactNode;
}

/** A short text with details on hover, tap or click. They float, so that nothing moves. */
export function TextWithDetails({ details, children }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const close = () => {
    setExpanded(false);
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.button}
        title={details}
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(!expanded);
        }}
        onBlur={({ relatedTarget }) => {
          if (relatedTarget) close();
        }}
      >
        {children}
      </button>
      <AnchoredOverlay
        renderAnchor={null}
        anchorRef={button}
        open={expanded}
        onClose={close}
        displayInViewport
        // There is nothing to focus in the details, so the keyboard stays on the button.
        focusTrapSettings={{ disabled: true }}
        focusZoneSettings={{ disabled: true }}
        overlayProps={{ role: 'status', preventFocusOnOpen: true, preventFocusOnClose: true }}
      >
        <div className={styles.details}>{details}</div>
      </AnchoredOverlay>
    </>
  );
}
