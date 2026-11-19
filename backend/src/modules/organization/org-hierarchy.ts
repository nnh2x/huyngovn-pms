import { BadRequestException } from '@nestjs/common';

export type OrgNode = { id: string; parentId: string | null };

/** Reject parent assignment that would create a cycle in the tree. */
export function assertNoOrgCycle(
  nodes: OrgNode[],
  unitId: string,
  newParentId: string | null,
): void {
  if (!newParentId || newParentId === unitId) {
    if (newParentId === unitId) {
      throw new BadRequestException('Unit cannot be its own parent');
    }
    return;
  }

  const parentById = new Map(nodes.map((n) => [n.id, n.parentId]));
  let cursor: string | null = newParentId;
  const visited = new Set<string>();

  while (cursor) {
    if (cursor === unitId) {
      throw new BadRequestException('Hierarchy cycle detected');
    }
    if (visited.has(cursor)) break;
    visited.add(cursor);
    cursor = parentById.get(cursor) ?? null;
  }
}
