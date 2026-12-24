import { BaseStyles, Heading } from '@primer/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import styles from './App.module.css';
import { Overview } from './Overview.tsx';

export function App() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <BaseStyles>
        <main className={styles.page}>
          <Heading as="h1" variant="large">
            orGHanize
          </Heading>
          <Overview />
        </main>
      </BaseStyles>
    </QueryClientProvider>
  );
}
