// Pure mapping from RevenueCat customer info to what the app unlocks.
// Kept free of the SDK runtime so it can be unit tested.
import { PROGRAMS, PlanId } from './mocks';

export const ENTITLEMENT = 'dball_full';

/** Store product id of a program's one-time purchase: dball_program_<id with - as _>. */
export const programProductId = (programId: string) => `dball_program_${programId.replace(/-/g, '_')}`;

export const PACKAGE_FOR_PLAN: Record<PlanId, string> = {
  monthly: '$rc_monthly',
  quarterly: '$rc_three_month',
  annual: '$rc_annual',
};

export const PLAN_FOR_PRODUCT: Record<string, PlanId> = {
  dball_monthly: 'monthly',
  dball_quarterly: 'quarterly',
  dball_annual: 'annual',
};

export interface ActivePlan {
  planId?: PlanId;
  expiresAt?: Date;
  willRenew: boolean;
}

/** The subset of RevenueCat's CustomerInfo this app reads. */
export interface CustomerInfoLike {
  entitlements: {
    active: Record<string, { productIdentifier: string; expirationDate: string | null; willRenew: boolean } | undefined>;
  };
  allPurchasedProductIdentifiers: string[];
}

export interface Access {
  isSubscriber: boolean;
  ownedPrograms: Set<string>;
  activePlan?: ActivePlan;
}

export function deriveAccess(info: CustomerInfoLike | null | undefined): Access {
  const entitlement = info?.entitlements.active[ENTITLEMENT];
  const purchased = new Set(info?.allPurchasedProductIdentifiers ?? []);
  const ownedPrograms = new Set(PROGRAMS.filter((p) => purchased.has(programProductId(p.id))).map((p) => p.id));
  return {
    isSubscriber: !!entitlement,
    ownedPrograms,
    activePlan: entitlement
      ? {
          planId: PLAN_FOR_PRODUCT[entitlement.productIdentifier],
          expiresAt: entitlement.expirationDate ? new Date(entitlement.expirationDate) : undefined,
          willRenew: entitlement.willRenew,
        }
      : undefined,
  };
}

/** Subscribers see everything; otherwise only programs bought once. */
export const canAccess = (access: Pick<Access, 'isSubscriber' | 'ownedPrograms'>, programId: string) =>
  access.isSubscriber || access.ownedPrograms.has(programId);
