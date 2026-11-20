import type { ApprovalTaskStatus } from '../../database/entities/approval-instance-task.entity';

export type StepTask = {
  stepIndex: number;
  status: ApprovalTaskStatus;
};

export function sortedStepIndices(tasks: StepTask[]): number[] {
  return [...new Set(tasks.map((t) => t.stepIndex))].sort((a, b) => a - b);
}

export function isStepComplete(tasks: StepTask[], stepIndex: number): boolean {
  const atStep = tasks.filter((t) => t.stepIndex === stepIndex);
  return (
    atStep.length > 0 &&
    atStep.every((t) => t.status === 'approved' || t.status === 'skipped')
  );
}

export function nextStepIndex(
  tasks: StepTask[],
  currentStep: number,
): number | null {
  const indices = sortedStepIndices(tasks);
  const pos = indices.indexOf(currentStep);
  if (pos < 0) return null;
  if (pos === indices.length - 1) return null;
  return indices[pos + 1] ?? null;
}

export function isWorkflowComplete(tasks: StepTask[]): boolean {
  return tasks.every((t) => t.status === 'approved' || t.status === 'skipped');
}
