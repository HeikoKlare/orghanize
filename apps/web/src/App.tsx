import { BaseStyles, Heading } from '@primer/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import styles from './App.module.css';
import { Installation } from './installation/Installation.tsx';
import { Navigation } from './navigation/Navigation.tsx';
import { Overview } from './Overview.tsx';

export function App() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <BaseStyles>
        <div className={styles.app}>
          <header className={styles.panel}>
            <div className={styles.name}>
              <Heading as="h1" variant="medium">
                orGHanize
              </Heading>
              <Installation />
            </div>
            <Navigation />
          </header>
          {/* Can be focused, so that the keyboard continues here after choosing the page. */}
          <main id="overview" tabIndex={-1} className={styles.main}>
            <Overview />
          </main>
        </div>
      </BaseStyles>
    </QueryClientProvider>
  );
}
