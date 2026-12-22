// Pure mapping from RevenueCat customer info to what the app unlocks.
// Kept free of the SDK runtime so it can be unit tested.
//
// Product lines: DBALL Vert (workout programs, v1), DBALL Academy (courses, later)
// and a bundle of both. Each line has its own entitlement; bundle products are
// attached to both entitlements in RevenueCat, so checking "vert" covers Vert and
// bundle subscribers alike. All subscriptions live in ONE App Store subscription
// group (bundle ranked highest) so nobody can pay for Vert and the bundle at once.
// Store product ids can never be reused, so they are namespaced by line now:
//   dball_<line>_<monthly|annual>   e.g. dball_vert_monthly, dball_bundle_annual
import { PlanId } from './plans';

export type ProductLine = 'vert' | 'academy' | 'bundle';

export const ENTITLEMENTS = { vert: 'vert', academy: 'academy' } as const;
/** v1 ships DBALL Vert: its entitlement unlocks every workout program. */
export const ENTITLEMENT = ENTITLEMENTS.vert;

/** Store product id of a program's one-time purchase: dball_program_<id with - as _>. */
export const programProductId = (programId: string) => `dball_program_${programId.replace(/-/g, '_')}`;

/** Inverse of programProductId. Program ids never contain "_", so this is exact. */
export const programIdOfProduct = (productId: string) => {
  const m = productId.match(/^dball_program_([a-z0-9_]+)$/);
  return m ? m[1].replace(/_/g, '-') : undefined;
};

export const PACKAGE_FOR_PLAN: Record<PlanId, string> = {
  monthly: '$rc_monthly',
  annual: '$rc_annual',
};

export const subscriptionProductId = (line: ProductLine, plan: PlanId) => `dball_${line}_${plan}`;

/** "dball_bundle_annual" -> { line: 'bundle', planId: 'annual' }; undefined for anything else. */
export function parseSubscriptionProduct(productId: string): { line: ProductLine; planId: PlanId } | undefined {
  const m = productId.match(/^dball_(vert|academy|bundle)_(monthly|annual)$/);
  return m ? { line: m[1] as ProductLine, planId: m[2] as PlanId } : undefined;
}

export interface ActivePlan {
  /** Which subscription grants access: Vert itself or the bundle. */
  line?: ProductLine;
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
  const ownedPrograms = new Set(
    (info?.allPurchasedProductIdentifiers ?? []).map(programIdOfProduct).filter((id): id is string => !!id)
  );
  return {
    isSubscriber: !!entitlement,
    ownedPrograms,
    activePlan: entitlement
      ? {
          ...parseSubscriptionProduct(entitlement.productIdentifier),
          expiresAt: entitlement.expirationDate ? new Date(entitlement.expirationDate) : undefined,
          willRenew: entitlement.willRenew,
        }
      : undefined,
  };
}

/** Lines the v1 subscription (the "vert" entitlement) unlocks. Academy and the bundle are sold later. */
export const SUBSCRIPTION_LINES: readonly string[] = [ENTITLEMENTS.vert];

/**
 * A program opens if it's on sale in this build and the user either subscribes
 * to its line or bought it once. Subscribing to Vert never opens another line.
 */
export const canAccess = (
  access: Pick<Access, 'isSubscriber' | 'ownedPrograms'>,
  program: { id: string; line: string; comingSoon?: boolean }
) =>
  !program.comingSoon &&
  ((access.isSubscriber && SUBSCRIPTION_LINES.includes(program.line)) || access.ownedPrograms.has(program.id));
