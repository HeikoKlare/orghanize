import type { PullRequest } from '@orghanize/core';
import { Link } from '@primer/react';
import { Age } from './Age.tsx';
import styles from './PullRequestTable.module.css';
import { RepositoryName } from './RepositoryName.tsx';
import { CopilotReviewState } from './reviews/CopilotReviewState.tsx';
import { HumanReviewState } from './reviews/HumanReviewState.tsx';

interface Props {
  pullRequest: PullRequest;
  now: Date;
}

/** One pull request, with its cells in the order of the columns. */
export function PullRequestRow({ pullRequest, now }: Props) {
  const { url, title, number, repository, createdAt, readySince } = pullRequest;
  const { repositoryIsFork, humanReview, copilotReview } = pullRequest;
  return (
    <tr>
      <td className={styles.title}>
        <Link href={url}>
          {title} <span className={styles.number}>#{number}</span>
        </Link>
      </td>
      <td className={styles.repository}>
        <RepositoryName name={repository} isFork={repositoryIsFork} />
      </td>
      <td className={styles.age} data-label="Open">
        <Age since={new Date(createdAt)} now={now} />
      </td>
      <td className={styles.age} data-label="Ready">
        {readySince ? <Age since={new Date(readySince)} now={now} /> : 'Draft'}
      </td>
      <td className={styles.review} data-label="Human review">
        <HumanReviewState review={humanReview} />
      </td>
      <td className={styles.review} data-label="Copilot review">
        {copilotReview && <CopilotReviewState review={copilotReview} />}
      </td>
    </tr>
  );
}
