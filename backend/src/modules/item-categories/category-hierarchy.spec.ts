import { assertNoCategoryCycle } from './category-hierarchy';

describe('item category hierarchy', () => {
  it('rejects self parent', () => {
    expect(() => assertNoCategoryCycle([], 'a', 'a')).toThrow();
  });

  it('allows valid parent', () => {
    expect(() =>
      assertNoCategoryCycle(
        [
          { id: 'a', parentId: null },
          { id: 'b', parentId: 'a' },
        ],
        'c',
        'b',
      ),
    ).not.toThrow();
  });
});
