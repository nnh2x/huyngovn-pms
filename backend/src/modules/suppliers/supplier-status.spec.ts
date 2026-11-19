type Status = 'draft' | 'pending_review' | 'approved' | 'rejected';

function canSubmit(status: Status): boolean {
  return status === 'draft' || status === 'rejected';
}

describe('supplier registration status', () => {
  it('allows submit from draft', () => {
    expect(canSubmit('draft')).toBe(true);
  });

  it('blocks submit when approved', () => {
    expect(canSubmit('approved')).toBe(false);
  });
});
