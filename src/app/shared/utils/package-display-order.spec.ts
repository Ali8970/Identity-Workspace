import { sortPackagesByDisplayOrder } from './package-display-order';

describe('sortPackagesByDisplayOrder', () => {
  it('follows displayOrder, and keeps the API sequence when two packages share a number', () => {
    const catalogue = [
      { packageId: 'crm-trial', displayOrder: 0 },
      { packageId: 'listing-trial', displayOrder: 1 },
      { packageId: 'paid', displayOrder: 1 },
      { packageId: 'combined', displayOrder: 2 },
      { packageId: 'landlord', displayOrder: 3 },
    ];
    const shuffled = [catalogue[2], catalogue[4], catalogue[1], catalogue[3], catalogue[0]];

    expect(sortPackagesByDisplayOrder(catalogue).map((pkg) => pkg.packageId)).toEqual([
      'crm-trial',
      'listing-trial',
      'paid',
      'combined',
      'landlord',
    ]);
    expect(sortPackagesByDisplayOrder(shuffled).map((pkg) => pkg.packageId)).toEqual([
      'crm-trial',
      'paid',
      'listing-trial',
      'combined',
      'landlord',
    ]);
  });
});
