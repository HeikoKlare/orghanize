import { Label, type LabelProps } from '@primer/react';
import styles from './ReviewState.module.css';

interface Props {
  text: string;
  variant: NonNullable<LabelProps['variant']>;
  /** Whether commits were pushed after the review. */
  outdated: boolean;
}

/** The state of a review as a badge, the same for people and Copilot. */
export function ReviewState({ text, variant, outdated }: Props) {
  return (
    <>
      <Label variant={variant} className={styles.badge ?? ''}>
        {text}
      </Label>
      {outdated && <span className={styles.outdated}> outdated</span>}
    </>
  );
}
