import { canSupplierPortalWriteProfile } from './supplier-portal-permissions';

describe('supplier portal permissions', () => {
  it('sales can write profile', () => {
    expect(canSupplierPortalWriteProfile('sales')).toBe(true);
  });

  it('delivery cannot write profile', () => {
    expect(canSupplierPortalWriteProfile('delivery')).toBe(false);
  });
});
