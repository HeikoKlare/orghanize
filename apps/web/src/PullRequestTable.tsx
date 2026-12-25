import type { PullRequest } from '@orghanize/core';
import { Link } from '@primer/react';
import { Age } from './Age.tsx';
import styles from './PullRequestTable.module.css';

interface Props {
  pullRequests: PullRequest[];
  now: Date;
}

/** Longest ready first, drafts last. Drafts among themselves: oldest first. */
function compareReadiness(a: PullRequest, b: PullRequest): number {
  if (a.readySince && b.readySince) return Date.parse(a.readySince) - Date.parse(b.readySince);
  if (a.readySince) return -1;
  if (b.readySince) return 1;
  return Date.parse(a.createdAt) - Date.parse(b.createdAt);
}

export function PullRequestTable({ pullRequests, now }: Props) {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Pull request</th>
          <th>Repository</th>
          <th>Open since</th>
          <th>Ready since</th>
        </tr>
      </thead>
      <tbody>
        {pullRequests
          .toSorted(compareReadiness)
          .map(({ url, title, number, repository, createdAt, readySince }) => (
            <tr key={url}>
              <td className={styles.title}>
                <Link href={url}>
                  {title} <span className={styles.number}>#{number}</span>
                </Link>
              </td>
              <td className={styles.repository}>{repository}</td>
              <td className={styles.age} data-label="Open since">
                <Age since={new Date(createdAt)} now={now} />
              </td>
              <td className={styles.age} data-label="Ready since">
                {readySince ? <Age since={new Date(readySince)} now={now} /> : 'Draft'}
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}
