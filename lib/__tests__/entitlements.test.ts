import { CustomerInfoLike, ENTITLEMENT, canAccess, deriveAccess, programProductId } from '../entitlements';

const info = (overrides: Partial<CustomerInfoLike> & { entitled?: { productIdentifier: string; expirationDate: string | null; willRenew: boolean } } = {}): CustomerInfoLike => ({
  entitlements: { active: overrides.entitled ? { [ENTITLEMENT]: overrides.entitled } : {} },
  allPurchasedProductIdentifiers: overrides.allPurchasedProductIdentifiers ?? [],
});

describe('programProductId', () => {
  it('replaces every dash with an underscore', () => {
    expect(programProductId('painkillers')).toBe('dball_program_painkillers');
    expect(programProductId('2-foot-intermediate')).toBe('dball_program_2_foot_intermediate');
  });
});

describe('deriveAccess', () => {
  it('gives no access without customer info', () => {
    for (const empty of [null, undefined]) {
      const a = deriveAccess(empty);
      expect(a.isSubscriber).toBe(false);
      expect(a.ownedPrograms.size).toBe(0);
      expect(a.activePlan).toBeUndefined();
    }
  });

  it('maps the active entitlement to the plan, expiry and renewal', () => {
    const a = deriveAccess(info({ entitled: { productIdentifier: 'dball_quarterly', expirationDate: '2027-03-01T10:00:00Z', willRenew: true } }));
    expect(a.isSubscriber).toBe(true);
    expect(a.activePlan).toEqual({ planId: 'quarterly', expiresAt: new Date('2027-03-01T10:00:00Z'), willRenew: true });
  });

  it.each([
    ['dball_monthly', 'monthly'],
    ['dball_quarterly', 'quarterly'],
    ['dball_annual', 'annual'],
  ])('%s is the %s plan', (product, plan) => {
    expect(deriveAccess(info({ entitled: { productIdentifier: product, expirationDate: null, willRenew: false } })).activePlan?.planId).toBe(plan);
  });

  it('keeps subscriber access for an unknown product (e.g. a promo granted in RevenueCat)', () => {
    const a = deriveAccess(info({ entitled: { productIdentifier: 'rc_promo_dball_full_lifetime', expirationDate: null, willRenew: false } }));
    expect(a.isSubscriber).toBe(true);
    expect(a.activePlan?.planId).toBeUndefined();
    expect(a.activePlan?.expiresAt).toBeUndefined();
  });

  it('ignores other entitlements', () => {
    const a = deriveAccess({
      entitlements: { active: { something_else: { productIdentifier: 'dball_monthly', expirationDate: null, willRenew: true } } },
      allPurchasedProductIdentifiers: [],
    });
    expect(a.isSubscriber).toBe(false);
  });

  it('collects programs bought once, ignoring subscriptions and unknown products', () => {
    const a = deriveAccess(
      info({ allPurchasedProductIdentifiers: ['dball_program_painkillers', 'dball_program_2_foot_intermediate', 'dball_monthly', 'dball_program_nope'] })
    );
    expect([...a.ownedPrograms].sort()).toEqual(['2-foot-intermediate', 'painkillers']);
    expect(a.isSubscriber).toBe(false);
  });
});

describe('canAccess', () => {
  it('lets subscribers into every program', () => {
    expect(canAccess({ isSubscriber: true, ownedPrograms: new Set() }, 'painkillers')).toBe(true);
  });

  it('lets free users only into programs they bought', () => {
    const access = { isSubscriber: false, ownedPrograms: new Set(['painkillers']) };
    expect(canAccess(access, 'painkillers')).toBe(true);
    expect(canAccess(access, 'knee-proof')).toBe(false);
  });
});
