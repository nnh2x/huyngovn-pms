import { BadRequestException } from '@nestjs/common';

/**
 * Minimal event shape needed by the RFQ mutation guards. Kept structural
 * so every service (sourcing, quotations, purchase orders) can enforce
 * the same rule without cross-module service dependencies.
 */
export type RfqCancellableEvent = {
  status: string;
  cancellationApprovalStatus?: string | null;
};

export function isRfqCancellationPending(event: RfqCancellableEvent): boolean {
  return event.cancellationApprovalStatus === 'pending';
}

/**
 * Centralized RFQ freeze rule: a cancelled RFQ accepts no mutation, and
 * while a cancellation approval is pending every conflicting operation
 * (quotation edits/submits, negotiations, award, invitations, PO
 * creation) is blocked until the request is decided.
 */
export function assertRfqMutable(event: RfqCancellableEvent): void {
  if (event.status === 'cancelled') {
    throw new BadRequestException('RFQ has been cancelled');
  }
  if (event.status === 'closed') {
    throw new BadRequestException('RFQ has been closed');
  }
  if (isRfqCancellationPending(event)) {
    throw new BadRequestException(
      'RFQ cancellation is pending approval — operations are locked until the request is decided',
    );
  }
}
