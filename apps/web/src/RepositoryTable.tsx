import { countByRepository, type PullRequest } from '@orghanize/core';
import { Button, Checkbox } from '@primer/react';
import { useMemo } from 'react';
import styles from './RepositoryTable.module.css';

interface Props {
  pullRequests: PullRequest[];
  deselected: ReadonlySet<string>;
  onChange: (deselected: ReadonlySet<string>) => void;
}

/** Lists the repositories of the pull requests and lets the user select some of them. */
export function RepositoryTable({ pullRequests, deselected, onChange }: Props) {
  const repositories = useMemo(() => countByRepository(pullRequests), [pullRequests]);

  const toggle = (repository: string) => {
    const changed = new Set(deselected);
    if (!changed.delete(repository)) changed.add(repository);
    onChange(changed);
  };

  return (
    <section className={styles.repositories}>
      <div className={styles.actions}>
        <Button
          size="small"
          onClick={() => {
            onChange(new Set());
          }}
        >
          Select all
        </Button>
        <Button
          size="small"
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
    </section>
  );
}
