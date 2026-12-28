import { countPullRequestsByRepository, type PullRequest } from '@orghanize/core';
import { Button, Checkbox } from '@primer/react';
import { useMemo } from 'react';
import styles from './RepositoryFilter.module.css';

interface Props {
  pullRequests: PullRequest[];
  deselected: ReadonlySet<string>;
  onChange: (deselected: ReadonlySet<string>) => void;
}

/** Lets the user select the repositories whose pull requests are shown. Closed until needed. */
export function RepositoryFilter({ pullRequests, deselected, onChange }: Props) {
  const repositories = useMemo(() => countPullRequestsByRepository(pullRequests), [pullRequests]);

  const selectedCount = repositories.filter(({ repository }) => !deselected.has(repository)).length;

  const toggle = (repository: string) => {
    const changed = new Set(deselected);
    if (!changed.delete(repository)) changed.add(repository);
    onChange(changed);
  };

  return (
    <details className={styles.filter}>
      <summary className={styles.summary}>
        <span className={styles.name}>Filter by repository</span>{' '}
        <span className={styles.state}>
          {selectedCount === repositories.length
            ? 'All selected'
            : `${String(selectedCount)} of ${String(repositories.length)} selected`}
        </span>
      </summary>
      <div className={styles.actions}>
        <Button
          onClick={() => {
            onChange(new Set());
          }}
        >
          Select all
        </Button>
        <Button
          onClick={() => {
            onChange(new Set([...deselected, ...repositories.map(({ repository }) => repository)]));
          }}
        >
          Select none
        </Button>
      </div>
      <table className={styles.table} aria-label="Repositories">
        <thead>
          <tr>
            <th>Repository</th>
            <th className={styles.count}>Pull requests</th>
          </tr>
        </thead>
        <tbody>
          {repositories.map(({ repository, pullRequests }) => (
            <tr key={repository}>
              <td>
                <label className={styles.label}>
                  <Checkbox
                    checked={!deselected.has(repository)}
                    onChange={() => {
                      toggle(repository);
                    }}
                  />
                  {repository}
                </label>
              </td>
              <td className={styles.count}>{pullRequests}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
