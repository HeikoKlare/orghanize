import { useEffect, useState } from 'react';

const minute = 60 * 1000;

/** The current time. Updates every minute and when the user returns to the page. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => {
      setNow(new Date());
    };
    const timer = setInterval(update, minute);
    // Browsers stop or slow down timers of pages in the background.
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return now;
}
