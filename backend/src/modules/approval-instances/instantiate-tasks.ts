import type { ApprovalTaskStatus } from '../../database/entities/approval-instance-task.entity';

export type WorkflowStepSnapshot = {
  stepIndex: number;
  approverRole: string;
  approverUserId?: string | null;
};

export type InstantiatedTask = WorkflowStepSnapshot & {
  status: ApprovalTaskStatus;
};

export function buildTaskSnapshot(steps: WorkflowStepSnapshot[]): {
  currentStepIndex: number;
  tasks: InstantiatedTask[];
} {
  if (steps.length === 0) {
    throw new Error('Workflow must have at least one step');
  }
  const indices = [...new Set(steps.map((s) => s.stepIndex))].sort(
    (a, b) => a - b,
  );
  const currentStepIndex = indices[0];
  const tasks: InstantiatedTask[] = steps.map((step) => ({
    ...step,
    status:
      step.stepIndex === currentStepIndex
        ? ('pending' as const)
        : ('waiting' as const),
  }));
  return { currentStepIndex, tasks };
}
