/**
 * Pure idempotency helper (mirrors OutboxService.enqueue lookup behavior).
 */
function resolveOutboxId(
  key: string,
  existing: Map<string, { id: string }>,
  create: () => { id: string },
): { id: string } {
  const found = existing.get(key);
  if (found) return found;
  const row = create();
  existing.set(key, row);
  return row;
}

describe('outbox idempotency', () => {
  it('reuses the same id for duplicate keys', () => {
    const store = new Map<string, { id: string }>();
    let created = 0;
    const first = resolveOutboxId('k1', store, () => {
      created += 1;
      return { id: `id-${created}` };
    });
    const second = resolveOutboxId('k1', store, () => {
      created += 1;
      return { id: `id-${created}` };
    });
    expect(first.id).toBe(second.id);
    expect(created).toBe(1);
  });
});
