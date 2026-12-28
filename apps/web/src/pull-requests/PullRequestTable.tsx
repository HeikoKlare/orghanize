import {
  copilotReviewStates,
  humanReviewStates,
  shortRepositoryName,
  type PullRequest,
} from '@orghanize/core';
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { useMemo } from 'react';
import type { Layout } from './layout.ts';
import { PullRequestRow } from './PullRequestRow.tsx';
import styles from './PullRequestTable.module.css';
import { SortableHeading } from './SortableHeading.tsx';
import { ScrollArea } from './ScrollArea.tsx';
import { SortControls } from './SortControls.tsx';

interface Props {
  pullRequests: PullRequest[];
  now: Date;
  layout: Layout;
  /** Whether a table shows titles completely instead of shortening them. */
  fullTitles: boolean;
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text },
});

/** Greater for older dates, as the page shows them as ages. */
const ageOf = (date: string) => -Date.parse(date);

const orderOf = <State,>(states: readonly State[], review: { state: State } | null) =>
  review ? states.indexOf(review.state) : undefined;

/** Pull requests without a review come last in both directions. */
const reviewSorting = { sortDescFirst: false, sortUndefined: 'last' } as const;

interface Row extends PullRequest {
  /** What the repository is sorted by. */
  repositoryOrder: string;
  /** The place in the order in which the page opens. */
  defaultOrder: number;
}

const column = createColumnHelper<typeof features, Row>();

/** What the columns are sorted by, in the order in which they are shown. */
const columns = column.columns([
  column.accessor('title', { header: 'Pull request', sortFn: 'text' }),
  column.accessor('repositoryOrder', {
    id: 'repository',
    header: 'Repository',
    sortFn: 'text',
  }),
  column.accessor(({ createdAt }) => ageOf(createdAt), {
    id: 'openSince',
    header: 'Open since',
    sortDescFirst: true,
  }),
  // The page opens in this order. No two places are equal, so reversing it is exact.
  column.accessor('defaultOrder', {
    id: 'readySince',
    header: 'Ready since',
    sortDescFirst: false,
  }),
  column.accessor(({ humanReview }) => orderOf(humanReviewStates, humanReview), {
    id: 'humanReview',
    header: 'Human review',
    ...reviewSorting,
  }),
  column.accessor(({ copilotReview }) => orderOf(copilotReviewStates, copilotReview), {
    id: 'copilotReview',
    header: 'Copilot review',
    ...reviewSorting,
  }),
]);

/** Column headings that would not fit on a phone. */
const shortNames: Record<string, string> = { openSince: 'Open', readySince: 'Ready' };

const nameOf = (column: { columnDef: { header?: unknown } }) => String(column.columnDef.header);

const initialState = { sorting: [{ id: 'readySince', desc: false }] };

/** Drafts first, then those ready for the shortest time. If equal, the newest first. */
const byDefaultOrder = (a: PullRequest, b: PullRequest) => {
  // Drafts are not ready yet, which is later than any date.
  const readyA = a.readySince ? Date.parse(a.readySince) : Number.MAX_VALUE;
  const readyB = b.readySince ? Date.parse(b.readySince) : Number.MAX_VALUE;
  return readyB - readyA || Date.parse(b.createdAt) - Date.parse(a.createdAt);
};

/** Pull requests that are equal in the sorted column stay in this order. */
const rowsOf = (pullRequests: PullRequest[], isTable: boolean): Row[] =>
  pullRequests.toSorted(byDefaultOrder).map((pullRequest, defaultOrder) => {
    const { repository } = pullRequest;
    // A table shows short names. Those that are the same are sorted by owner.
    const repositoryOrder = isTable
      ? `${shortRepositoryName(repository)} ${repository}`
      : repository;
    return { ...pullRequest, repositoryOrder, defaultOrder };
  });

export function PullRequestTable({ pullRequests, now, layout, fullTitles }: Props) {
  const isTable = layout !== 'blocks';
  const rows = useMemo(() => rowsOf(pullRequests, isTable), [pullRequests, isTable]);
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: ({ url }) => url,
    initialState,
    enableSortingRemoval: false,
    enableMultiSort: false,
  });
  const [title, repository, ...others] = table.getFlatHeaders();
  if (!title || !repository) throw new Error('The columns for title and repository are missing');
  // Ages and reviews matter more than the repository, which is also below the title there.
  const headers =
    layout === 'narrow-table' ? [title, ...others, repository] : [title, repository, ...others];
  const sortedColumn = headers.find(({ column }) => column.getIsSorted())?.column;
  const classNames = [
    styles.table,
    isTable ? styles.compact : styles.blocks,
    isTable && (fullTitles ? styles.fullTitles : styles.shortTitles),
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <>
      {!isTable && sortedColumn && (
        <SortControls
          columns={headers.map(({ id, column }) => ({ id, name: nameOf(column) }))}
          sortedBy={sortedColumn.id}
          direction={sortedColumn.getIsSorted() || 'asc'}
          onColumnChange={(id) => table.getColumn(id)?.toggleSorting()}
          onReverse={() => {
            sortedColumn.toggleSorting();
          }}
        />
      )}
      <ScrollArea isTable={isTable}>
        <table className={classNames} aria-label="Pull requests">
          <thead>
            <tr>
              {headers.map((header) => (
                <SortableHeading
                  key={header.id}
                  direction={header.column.getIsSorted()}
                  onSort={header.column.getToggleSortingHandler()}
                >
                  {(layout === 'narrow-table' && shortNames[header.id]) || nameOf(header.column)}
                </SortableHeading>
              ))}
            </tr>
          </thead>
          {/* The key closes opened details, which would not follow their text to the new layout. */}
          <tbody key={layout}>
            {table.getRowModel().rows.map(({ id, original }) => (
              <PullRequestRow key={id} pullRequest={original} now={now} layout={layout} />
            ))}
          </tbody>
        </table>
      </ScrollArea>
    </>
  );
}
