import { BadRequestException } from '@nestjs/common';

export type CategoryNode = { id: string; parentId: string | null };

export function assertNoCategoryCycle(
  nodes: CategoryNode[],
  categoryId: string,
  newParentId: string | null,
): void {
  if (!newParentId || newParentId === categoryId) {
    if (newParentId === categoryId) {
      throw new BadRequestException('Category cannot be its own parent');
    }
    return;
  }

  const parentById = new Map(nodes.map((n) => [n.id, n.parentId]));
  let cursor: string | null = newParentId;
  const visited = new Set<string>();

  while (cursor) {
    if (cursor === categoryId) {
      throw new BadRequestException('Hierarchy cycle detected');
    }
    if (visited.has(cursor)) break;
    visited.add(cursor);
    cursor = parentById.get(cursor) ?? null;
  }
}
