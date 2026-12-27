import type { PullRequest } from '@orghanize/core';
import { Link } from '@primer/react';
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { useMemo } from 'react';
import { Age } from './Age.tsx';
import { CopilotReviewState } from './CopilotReviewState.tsx';
import { HumanReviewState } from './HumanReviewState.tsx';
import styles from './PullRequestTable.module.css';
import { SortableHeading } from './SortableHeading.tsx';

interface Props {
  pullRequests: PullRequest[];
  now: Date;
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text },
});

/** Greater for older dates, as the page shows them as ages. */
const ageOf = (date: string) => -Date.parse(date);

/** From what needs work to what nobody has looked at, as in the spec. */
const humanReviewOrder = ['changes-requested', 'approved', 'commented', undefined];

/** From what needs work to what tells nothing. */
const copilotReviewOrder = [
  'changes-recommended',
  'human-review-required',
  'approved',
  'unrecognized',
  undefined,
];

const column = createColumnHelper<typeof features, PullRequest>();

/** What the columns are sorted by, in the order in which they are shown. */
const columns = column.columns([
  column.accessor('title', { header: 'Pull request', sortFn: 'text' }),
  column.accessor('repository', { header: 'Repository', sortFn: 'text' }),
  column.accessor(({ createdAt }) => ageOf(createdAt), {
    id: 'openSince',
    header: 'Open since',
    sortDescFirst: true,
  }),
  column.accessor(({ readySince }) => (readySince ? ageOf(readySince) : undefined), {
    id: 'readySince',
    header: 'Ready since',
    sortDescFirst: true,
    // Drafts have no value and come last in both directions.
    sortUndefined: 'last',
  }),
  column.accessor(({ humanReview }) => humanReviewOrder.indexOf(humanReview?.state), {
    id: 'humanReview',
    header: 'Human review',
    sortDescFirst: false,
  }),
  column.accessor(({ copilotReview }) => copilotReviewOrder.indexOf(copilotReview?.state), {
    id: 'copilotReview',
    header: 'Copilot review',
    sortDescFirst: false,
  }),
]);

const initialState = { sorting: [{ id: 'readySince', desc: true }] };

export function PullRequestTable({ pullRequests, now }: Props) {
  // Pull requests that are equal in the sorted column stay in this order.
  const oldestFirst = useMemo(
    () => pullRequests.toSorted((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    [pullRequests],
  );
  const table = useTable({
    features,
    columns,
    data: oldestFirst,
    getRowId: ({ url }) => url,
    initialState,
    enableSortingRemoval: false,
    enableMultiSort: false,
  });
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          {table.getFlatHeaders().map((header) => (
            <SortableHeading
              key={header.id}
              direction={header.column.getIsSorted()}
              onSort={header.column.getToggleSortingHandler()}
            >
              <table.FlexRender header={header} />
            </SortableHeading>
          ))}
        </tr>
      </thead>
      <tbody>
        {table
          .getRowModel()
          .rows.map(
            ({
              original: {
                url,
                title,
                number,
                repository,
                createdAt,
                readySince,
                humanReview,
                copilotReview,
              },
            }) => (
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
                <td className={styles.review} data-label="Human review">
                  <HumanReviewState review={humanReview} />
                </td>
                <td className={styles.review} data-label="Copilot review">
                  {copilotReview && <CopilotReviewState review={copilotReview} />}
                </td>
              </tr>
            ),
          )}
      </tbody>
    </table>
  );
}
