import { buildTaskSnapshot } from './instantiate-tasks';

describe('buildTaskSnapshot', () => {
  it('sets first tier to pending and later tiers to waiting', () => {
    const { currentStepIndex, tasks } = buildTaskSnapshot([
      { stepIndex: 1, approverRole: 'buyer' },
      { stepIndex: 2, approverRole: 'buyer' },
      { stepIndex: 2, approverRole: 'platform_admin' },
    ]);
    expect(currentStepIndex).toBe(1);
    expect(tasks.filter((t) => t.status === 'pending')).toHaveLength(1);
    expect(tasks.filter((t) => t.status === 'waiting')).toHaveLength(2);
  });
});
