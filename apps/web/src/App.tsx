import { BaseStyles, Heading } from '@primer/react';
import { QueryClient, QueryClientProvider, type QueryClientConfig } from '@tanstack/react-query';
import { useState } from 'react';
import styles from './App.module.css';
import { Installation } from './installation/Installation.tsx';
import { Navigation } from './navigation/Navigation.tsx';
import { Overview } from './Overview.tsx';

// Browsers only know whether there is any network, not whether the server can be reached. So always
// ask it, instead of waiting for the internet.
const options = {
  defaultOptions: {
    queries: { networkMode: 'always', refetchOnReconnect: true },
    mutations: { networkMode: 'always' },
  },
} satisfies QueryClientConfig;

export function App() {
  const [queryClient] = useState(() => new QueryClient(options));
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
