import type { PageData } from '@orghanize/core';
import { usePageData } from '../shared/use-page-data.ts';
import styles from './Installation.module.css';

const names = { staging: 'Staging', production: 'Production' };

/** Only a server says what it is, so data without that comes from a preview. */
const nameOf = ({ environment }: PageData) => (environment ? names[environment] : 'Preview');

/** Tells where the app is running, and its version. */
export function Installation() {
  const { data, isError } = usePageData();
  const name = data ? nameOf(data) : isError && 'Unknown site';
  return (
    <p className={styles.installation}>
      {name && `${name} · `}Version {import.meta.env.APP_VERSION}
    </p>
  );
}
