import type { PullRequest } from '@orghanize/core';
import { CounterLabel, Heading, SegmentedControl, ToggleSwitch } from '@primer/react';
import { useId, useRef } from 'react';
import { z } from 'zod';
import { useStored } from '../shared/use-stored.ts';
import { useWidth } from '../shared/use-width.ts';
import type { Layout } from './layout.ts';
import styles from './PullRequestList.module.css';
import { PullRequestTable } from './PullRequestTable.tsx';

interface Props {
  pullRequests: PullRequest[];
  now: Date;
}

const views = ['list', 'table'] as const;

/** Room for all columns next to each other. Depends on the space, not on the window. */
const wideTable = 1152;

/** The pull requests as a list or a table, with the switches for it. */
export function PullRequestList({ pullRequests, now }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const isWide = useWidth(container) >= wideTable;
  const [view, setView] = useStored('orghanize.view', z.enum(views), 'list');
  const [fullTitles, setFullTitles] = useStored('orghanize.fullTitles', z.boolean(), false);

  let layout: Layout = view === 'table' ? 'narrow-table' : 'blocks';
  if (isWide) layout = 'wide-table';

  const fullTitlesSwitch = <FullTitlesSwitch checked={fullTitles} onChange={setFullTitles} />;
  return (
    <div ref={container}>
      <div className={styles.heading}>
        <Heading as="h2" variant="medium">
          Pull requests
        </Heading>
        <CounterLabel>{pullRequests.length}</CounterLabel>
        <div className={styles.right}>
          {isWide ? (
            fullTitlesSwitch
          ) : (
            <SegmentedControl
              aria-label="View"
              onChange={(index) => {
                setView(views[index] ?? 'list');
              }}
            >
              <SegmentedControl.Button selected={view === 'list'}>List</SegmentedControl.Button>
              <SegmentedControl.Button selected={view === 'table'}>Table</SegmentedControl.Button>
            </SegmentedControl>
          )}
        </div>
      </div>
      {layout === 'narrow-table' && fullTitlesSwitch}
      <div role="status">
        {pullRequests.length === 0 && <p className={styles.empty}>No repository selected</p>}
      </div>
      {/* Only hidden, so that it keeps the chosen order. */}
      <div hidden={pullRequests.length === 0}>
        <PullRequestTable
          pullRequests={pullRequests}
          now={now}
          layout={layout}
          fullTitles={fullTitles}
        />
      </div>
    </div>
  );
}

function FullTitlesSwitch(props: { checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return (
    <div className={styles.fullTitlesSwitch}>
      <span id={id}>Full titles</span>
      <ToggleSwitch size="small" aria-labelledby={id} {...props} />
    </div>
  );
}
