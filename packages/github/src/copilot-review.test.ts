import { expect, test } from 'vitest';
import { examples } from './copilot-review.examples.ts';
import { recognizeCopilotState } from './copilot-review.ts';

const recognize = (body: string, state = 'COMMENTED') => recognizeCopilotState({ state, body });

test.each([
  ['an approval', examples.approval, 'approved'],
  ['recommended changes', examples.changes, 'changes-recommended'],
  ['a need for human review', examples.humanReview, 'human-review-required'],
  ['an approval below a title', examples.approvalWithTitle, 'approved'],
])('recognises %s in a real review', (_, body, state) => {
  expect(recognize(body)).toBe(state);
  expect(recognize(body.replaceAll('\n', '\r\n'))).toBe(state);
});

test.each([
  ['a real review from before there were results', examples.withoutResult],
  ['a real review of no files', examples.nothingReviewed],
  ['an empty text', ''],
  ['an unknown result', examples.approval.replace('Approval recommended', 'Approval likely')],
  ['a known result with an addition', examples.approval.replace('recommended', 'recommended?')],
  ['another version of the format', examples.approval.replace('v2', 'v3')],
  ['a result that is only quoted', `The format is:\n\n${examples.approval}`],
  [
    'an unknown result before a known one',
    examples.approval.replace('###', '### Undecided\n\n###'),
  ],
])('does not guess the state of %s', (_, body) => {
  expect(recognize(body)).toBe('unrecognized');
});

test('a formal approval is one, whatever its text says', () => {
  expect(recognize('', 'APPROVED')).toBe('approved');
});

test('a dismissed approval still shows what Copilot said', () => {
  expect(recognize(examples.approval, 'DISMISSED')).toBe('approved');
  expect(recognize('', 'DISMISSED')).toBe('unrecognized');
});
