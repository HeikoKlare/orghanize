import { RepoForkedIcon } from '@primer/octicons-react';

/** The name of a repository, with a symbol in front of it if it is a fork. */
export function RepositoryName({ name, isFork }: { name: string; isFork: boolean }) {
  return (
    <>
      {isFork && (
        <>
          <RepoForkedIcon size={12} aria-label="Fork" />{' '}
        </>
      )}
      {name}
    </>
  );
}
