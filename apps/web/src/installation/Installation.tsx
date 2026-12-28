import type { Snapshot } from '@orghanize/core';
import { useSnapshot } from '../shared/use-snapshot.ts';
import styles from './Installation.module.css';

const names = { staging: 'Staging', production: 'Production' };

/** Only a server says what it is, so data without that comes from a preview. */
const nameOf = ({ environment }: Snapshot) => (environment ? names[environment] : 'Preview');

/** Tells where the app is running, and its version. */
export function Installation() {
  const { data, isError } = useSnapshot();
  const name = data ? nameOf(data) : isError && 'Unknown site';
  return (
    <p className={styles.installation}>
      {name && `${name} · `}Version {import.meta.env.VITE_VERSION}
    </p>
  );
}
