// Subscription plans shown on the paywall. Store ids live in lib/entitlements.ts.

export type PlanId = 'monthly' | 'annual';

export const PLANS: { id: PlanId; badgeKey?: string }[] = [
  { id: 'monthly', badgeKey: 'paywall.badge-popular' },
  { id: 'annual', badgeKey: 'paywall.badge-best' },
];
