import { AnchoredOverlay } from '@primer/react';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import styles from './TextWithDetails.module.css';

interface Props {
  /** Line breaks are kept. */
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
  useCloseOnScroll(expanded, setExpanded, button);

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

/**
 * Floating details do not follow a part of the page that scrolls on its own. They stay open while
 * they are scrolled themselves, as they can be higher than the screen.
 */
function useCloseOnScroll(
  isOpen: boolean,
  setExpanded: (expanded: boolean) => void,
  button: RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!isOpen) return;
    const onScroll = ({ target }: Event) => {
      if (target instanceof Element && target.contains(button.current)) setExpanded(false);
    };
    document.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [isOpen, setExpanded, button]);
}
