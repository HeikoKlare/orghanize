import type { PullRequest } from '@orghanize/core';
import { Link } from '@primer/react';
import { Age } from './Age.tsx';
import styles from './PullRequestTable.module.css';

interface Props {
  pullRequests: PullRequest[];
  now: Date;
}

export function PullRequestTable({ pullRequests, now }: Props) {
  const oldestFirst = pullRequests.toSorted(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Pull request</th>
          <th>Repository</th>
          <th>Open since</th>
        </tr>
      </thead>
      <tbody>
        {oldestFirst.map(({ url, title, number, repository, createdAt }) => (
          <tr key={url}>
            <td className={styles.title}>
              <Link href={url}>
                {title} <span className={styles.number}>#{number}</span>
              </Link>
            </td>
            <td>{repository}</td>
            <td className={styles.age}>
              <Age since={new Date(createdAt)} now={now} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
