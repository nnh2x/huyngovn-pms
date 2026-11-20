import {
  isStepComplete,
  isWorkflowComplete,
  nextStepIndex,
} from './advance-step';

describe('advance-step', () => {
  const tasks = [
    { stepIndex: 1, status: 'approved' as const },
    { stepIndex: 2, status: 'pending' as const },
    { stepIndex: 2, status: 'waiting' as const },
  ];

  it('detects incomplete parallel tier', () => {
    expect(isStepComplete(tasks, 2)).toBe(false);
  });

  it('advances from tier 1', () => {
    expect(nextStepIndex(tasks, 1)).toBe(2);
  });

  it('completes when all approved or skipped', () => {
    const done = [
      { stepIndex: 1, status: 'approved' as const },
      { stepIndex: 2, status: 'approved' as const },
      { stepIndex: 2, status: 'skipped' as const },
    ];
    expect(isWorkflowComplete(done)).toBe(true);
    expect(nextStepIndex(done, 2)).toBeNull();
  });
});
