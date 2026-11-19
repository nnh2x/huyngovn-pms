import {
  assertBuyerStatusTransition,
  canSupplierAccept,
} from './buyer-supplier-status';

describe('buyer-supplier link status', () => {
  it('supplier can accept invited only', () => {
    expect(canSupplierAccept('invited')).toBe(true);
    expect(canSupplierAccept('active')).toBe(false);
  });

  it('buyer suspend from active', () => {
    expect(assertBuyerStatusTransition('suspend', 'active')).toBe('suspended');
  });

  it('buyer cannot activate from invited', () => {
    expect(() => assertBuyerStatusTransition('activate', 'invited')).toThrow();
  });
});
