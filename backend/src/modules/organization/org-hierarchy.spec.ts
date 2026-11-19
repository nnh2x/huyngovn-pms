import { BadRequestException } from '@nestjs/common';
import { assertNoOrgCycle } from './org-hierarchy';

describe('assertNoOrgCycle', () => {
  const nodes = [
    { id: 'a', parentId: null },
    { id: 'b', parentId: 'a' },
    { id: 'c', parentId: 'b' },
  ];

  it('allows valid reparent', () => {
    expect(() => assertNoOrgCycle(nodes, 'c', 'a')).not.toThrow();
  });

  it('rejects cycle', () => {
    expect(() => assertNoOrgCycle(nodes, 'a', 'c')).toThrow(
      BadRequestException,
    );
  });
});
