import { applyConsumptionBalances } from './budget-consume';

describe('applyConsumptionBalances', () => {
  it('moves committed budget to consumed and reverses it', () => {
    expect(
      applyConsumptionBalances('100.00', '0.00', '40.00', 'consume'),
    ).toEqual({ committedAmount: '60.00', consumedAmount: '40.00' });
    expect(
      applyConsumptionBalances('60.00', '40.00', '15.00', 'reverse'),
    ).toEqual({ committedAmount: '75.00', consumedAmount: '25.00' });
  });
});
