import { useInstallationData } from '../shared/use-installation-data.ts';
import styles from './Installation.module.css';

const names = { preview: 'Preview', staging: 'Staging', production: 'Production' };

/** Tells where the app is running, and its version. */
export function Installation() {
  const { data, isError } = useInstallationData();
  const name = data ? names[data.environment] : isError && 'Unknown site';
  return (
    <p className={styles.installation}>
      {name && `${name} · `}Version {import.meta.env.APP_VERSION}
    </p>
  );
}
