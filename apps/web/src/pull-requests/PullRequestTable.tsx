import { copilotReviewStates, humanReviewStates, type PullRequest } from '@orghanize/core';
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

/** Pull requests without a review come after all others. */
const orderOf = <State,>(states: readonly State[], review: { state: State } | null) =>
  review ? states.indexOf(review.state) : states.length;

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
  column.accessor(({ humanReview }) => orderOf(humanReviewStates, humanReview), {
    id: 'humanReview',
    header: 'Human review',
    sortDescFirst: false,
  }),
  column.accessor(({ copilotReview }) => orderOf(copilotReviewStates, copilotReview), {
    id: 'copilotReview',
    header: 'Copilot review',
    sortDescFirst: false,
  }),
]);

/** Column headings that would not fit on a phone. */
const shortNames: Record<string, string> = { openSince: 'Open', readySince: 'Ready' };

const nameOf = (column: { columnDef: { header?: unknown } }) => String(column.columnDef.header);

const initialState = { sorting: [{ id: 'readySince', desc: true }] };

export function PullRequestTable({ pullRequests, now, layout, fullTitles }: Props) {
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
  const [title, repository, ...others] = table.getFlatHeaders();
  if (!title || !repository) throw new Error('The columns for title and repository are missing');
  // Ages and reviews matter more than the repository, which is also below the title there.
  const headers =
    layout === 'narrow-table' ? [title, ...others, repository] : [title, repository, ...others];
  const sortedColumn = headers.find(({ column }) => column.getIsSorted())?.column;
  const classNames = [
    styles.table,
    layout === 'blocks' ? styles.blocks : styles.compact,
    layout !== 'blocks' && (fullTitles ? styles.fullTitles : styles.shortTitles),
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <>
      {layout === 'blocks' && sortedColumn && (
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
      <ScrollArea isTable={layout !== 'blocks'}>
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
          {/* The key closes opened details, which look different in each layout. */}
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
