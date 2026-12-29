import { useInstallation } from '../shared/use-installation.ts';
import styles from './Installation.module.css';

const names = { preview: 'Preview', staging: 'Staging', production: 'Production' };

/** Tells where the app is running, and its version. */
export function Installation() {
  const { data, isError } = useInstallation();
  const name = data ? names[data.environment] : isError && 'Unknown site';
  return (
    <p className={styles.installation}>
      {name && `${name} · `}Version {data?.release ?? import.meta.env.APP_VERSION}
    </p>
  );
}
