import { CustomerInfoLike, ENTITLEMENT, canAccess, deriveAccess, parseSubscriptionProduct, programProductId, subscriptionProductId } from '../entitlements';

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

describe('subscription products', () => {
  it('names products by line and plan', () => {
    expect(subscriptionProductId('vert', 'monthly')).toBe('dball_vert_monthly');
    expect(subscriptionProductId('bundle', 'annual')).toBe('dball_bundle_annual');
  });

  it('parses them back, and rejects anything else', () => {
    expect(parseSubscriptionProduct('dball_academy_monthly')).toEqual({ line: 'academy', planId: 'monthly' });
    expect(parseSubscriptionProduct('dball_program_painkillers')).toBeUndefined();
    expect(parseSubscriptionProduct('dball_vert_weekly')).toBeUndefined();
    expect(parseSubscriptionProduct('dball_vert_quarterly')).toBeUndefined();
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
    const a = deriveAccess(info({ entitled: { productIdentifier: 'dball_vert_annual', expirationDate: '2027-03-01T10:00:00Z', willRenew: true } }));
    expect(a.isSubscriber).toBe(true);
    expect(a.activePlan).toEqual({ line: 'vert', planId: 'annual', expiresAt: new Date('2027-03-01T10:00:00Z'), willRenew: true });
  });

  it.each([
    ['dball_vert_monthly', 'monthly'],
    ['dball_vert_annual', 'annual'],
  ])('%s is the %s plan', (product, plan) => {
    expect(deriveAccess(info({ entitled: { productIdentifier: product, expirationDate: null, willRenew: false } })).activePlan?.planId).toBe(plan);
  });

  it('keeps subscriber access for an unknown product (e.g. a promo granted in RevenueCat)', () => {
    const a = deriveAccess(info({ entitled: { productIdentifier: 'rc_promo_vert_lifetime', expirationDate: null, willRenew: false } }));
    expect(a.isSubscriber).toBe(true);
    expect(a.activePlan?.planId).toBeUndefined();
    expect(a.activePlan?.expiresAt).toBeUndefined();
  });

  it('gives Vert access to bundle subscribers (bundle products carry the vert entitlement)', () => {
    const a = deriveAccess(info({ entitled: { productIdentifier: 'dball_bundle_annual', expirationDate: null, willRenew: true } }));
    expect(a.isSubscriber).toBe(true);
    expect(a.activePlan).toMatchObject({ line: 'bundle', planId: 'annual' });
  });

  it('does not unlock Vert with an Academy-only subscription', () => {
    const a = deriveAccess({
      entitlements: { active: { academy: { productIdentifier: 'dball_vert_monthly', expirationDate: null, willRenew: true } } },
      allPurchasedProductIdentifiers: [],
    });
    expect(a.isSubscriber).toBe(false);
  });

  it('collects programs bought once, ignoring subscriptions', () => {
    const a = deriveAccess(
      info({ allPurchasedProductIdentifiers: ['dball_program_painkillers', 'dball_program_2_foot_intermediate', 'dball_vert_monthly', 'dball_program_nope'] })
    );
    expect([...a.ownedPrograms].sort()).toEqual(['2-foot-intermediate', 'nope', 'painkillers']);
    expect(a.isSubscriber).toBe(false);
  });
});

describe('canAccess', () => {
  const vert = (id: string) => ({ id, line: 'vert' });

  it('lets Vert subscribers into every Vert program', () => {
    expect(canAccess({ isSubscriber: true, ownedPrograms: new Set() }, vert('painkillers'))).toBe(true);
  });

  it('lets free users only into programs they bought', () => {
    const access = { isSubscriber: false, ownedPrograms: new Set(['painkillers']) };
    expect(canAccess(access, vert('painkillers'))).toBe(true);
    expect(canAccess(access, vert('knee-proof'))).toBe(false);
  });

  it('never opens another line with the Vert subscription', () => {
    const access = { isSubscriber: true, ownedPrograms: new Set<string>() };
    expect(canAccess(access, { id: 'crossover-101', line: 'academy' })).toBe(false);
    expect(canAccess(access, { id: 'all-in', line: 'bundle' })).toBe(false);
  });

  it('keeps coming-soon programs closed, even if owned', () => {
    const access = { isSubscriber: true, ownedPrograms: new Set(['day-one']) };
    expect(canAccess(access, { ...vert('day-one'), comingSoon: true })).toBe(false);
  });
});
