import { shortRepositoryName, type PullRequest } from '@orghanize/core';
import { Link } from '@primer/react';
import { TextWithDetails } from '../shared/TextWithDetails.tsx';
import { Age } from './Age.tsx';
import type { Layout } from './layout.ts';
import styles from './PullRequestTable.module.css';
import { RepositoryName } from './RepositoryName.tsx';
import { CopilotReviewState } from './reviews/CopilotReviewState.tsx';
import { HumanReviewState } from './reviews/HumanReviewState.tsx';

interface Props {
  pullRequest: PullRequest;
  now: Date;
  layout: Layout;
}

/** One pull request, with its cells in the order of the columns. */
export function PullRequestRow({ pullRequest, now, layout }: Props) {
  const { url, title, number, repository, createdAt, readySince } = pullRequest;
  const { repositoryIsFork, humanReview, copilotReview } = pullRequest;

  const isTable = layout !== 'blocks';
  const shortName = isTable ? shortRepositoryName(repository) : repository;
  const name = <RepositoryName name={shortName} isFork={repositoryIsFork} />;
  const repositoryCell = (
    <td className={styles.repository}>
      {shortName === repository ? (
        name
      ) : (
        <TextWithDetails details={repository}>{name}</TextWithDetails>
      )}
    </td>
  );
  return (
    <tr>
      <td className={styles.title}>
        <Link href={url} className={styles.link ?? ''}>
          {/* Not on the link, as screen readers would read the title twice. */}
          <span className={styles.text} title={isTable ? title : undefined}>
            {title}
          </span>{' '}
          <span className={styles.number}>#{number}</span>
        </Link>
        {layout === 'narrow-table' && (
          // Screen readers find the repository in its own column.
          <div className={styles.secondLine} aria-hidden="true">
            {name}
          </div>
        )}
      </td>
      {layout !== 'narrow-table' && repositoryCell}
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
      {layout === 'narrow-table' && repositoryCell}
    </tr>
  );
}
