// Apple / Google in-app purchases through RevenueCat.
//
// App Store Connect / RevenueCat setup this code expects:
//   * Entitlement  "dball_full"  -> unlocks every program (DBALL completo).
//   * Offering "default" with packages $rc_monthly, $rc_three_month, $rc_annual
//     (products dball_monthly, dball_quarterly, dball_annual in one subscription group).
//   * One non-consumable per program: dball_program_<program id with _ for ->
//     e.g. dball_program_painkillers, dball_program_2_foot_intermediate.
//
// Without EXPO_PUBLIC_REVENUECAT_IOS_KEY (or in Expo Go) `configured` is false and
// MockSession falls back to the demo switches, so the app keeps working until the
// store is set up and a development build exists.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import Purchases, { CustomerInfo, PRODUCT_CATEGORY, PurchasesPackage } from 'react-native-purchases';
import { supabase } from '../lib/supabase';
import { PROGRAMS, PlanId } from '../lib/mocks';

export const ENTITLEMENT = 'dball_full';
export const programProductId = (programId: string) => `dball_program_${programId.replace(/-/g, '_')}`;

const PACKAGE_FOR_PLAN: Record<PlanId, string> = {
  monthly: '$rc_monthly',
  quarterly: '$rc_three_month',
  annual: '$rc_annual',
};
const PLAN_FOR_PRODUCT: Record<string, PlanId> = {
  dball_monthly: 'monthly',
  dball_quarterly: 'quarterly',
  dball_annual: 'annual',
};

// Expo Go has no StoreKit, so purchases only run in development / store builds.
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const API_KEY = IN_EXPO_GO
  ? undefined
  : Platform.select({
      ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
      android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
    });

export type PurchaseResult = 'purchased' | 'cancelled';

export interface ActivePlan {
  planId?: PlanId;
  expiresAt?: Date;
  willRenew: boolean;
}

interface PurchasesState {
  configured: boolean;
  isSubscriber: boolean;
  ownedPrograms: Set<string>;
  activePlan?: ActivePlan;
  /** Localised store price for a plan ("9,99 €"), once offerings have loaded. */
  priceFor: (plan: PlanId) => string | undefined;
  purchasePlan: (plan: PlanId) => Promise<PurchaseResult>;
  purchaseProgram: (programId: string) => Promise<PurchaseResult>;
  restore: () => Promise<void>;
}

const Ctx = createContext<PurchasesState | null>(null);

const isCancel = (e: unknown) => !!(e && typeof e === 'object' && 'userCancelled' in e && (e as { userCancelled?: boolean }).userCancelled);

export function PurchasesProvider({ children }: { children: React.ReactNode }) {
  const [configured, setConfigured] = useState(false);
  const [info, setInfo] = useState<CustomerInfo | null>(null);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);

  useEffect(() => {
    if (!API_KEY) return;
    Purchases.configure({ apiKey: API_KEY });
    setConfigured(true);

    Purchases.addCustomerInfoUpdateListener(setInfo);
    Purchases.getCustomerInfo().then(setInfo).catch(() => {});
    Purchases.getOfferings()
      .then((o) => setPackages(o.current?.availablePackages ?? []))
      .catch(() => {});

    // Tie purchases to the Supabase user so they follow the account across devices.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) Purchases.logIn(session.user.id).then((r) => setInfo(r.customerInfo)).catch(() => {});
      else Purchases.logOut().then(setInfo).catch(() => {});
    });
    return () => {
      Purchases.removeCustomerInfoUpdateListener(setInfo);
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<PurchasesState>(() => {
    const entitlement = info?.entitlements.active[ENTITLEMENT];
    const purchased = new Set(info?.allPurchasedProductIdentifiers ?? []);
    const ownedPrograms = new Set(PROGRAMS.filter((p) => purchased.has(programProductId(p.id))).map((p) => p.id));
    const pkg = (plan: PlanId) => packages.find((p) => p.identifier === PACKAGE_FOR_PLAN[plan]);

    return {
      configured,
      isSubscriber: !!entitlement,
      ownedPrograms,
      activePlan: entitlement
        ? {
            planId: PLAN_FOR_PRODUCT[entitlement.productIdentifier],
            expiresAt: entitlement.expirationDate ? new Date(entitlement.expirationDate) : undefined,
            willRenew: entitlement.willRenew,
          }
        : undefined,
      priceFor: (plan) => pkg(plan)?.product.priceString,
      purchasePlan: async (plan) => {
        const p = pkg(plan);
        if (!p) throw new Error(`No package for plan ${plan}`);
        try {
          const { customerInfo } = await Purchases.purchasePackage(p);
          setInfo(customerInfo);
          return 'purchased';
        } catch (e) {
          if (isCancel(e)) return 'cancelled';
          throw e;
        }
      },
      purchaseProgram: async (programId) => {
        const [product] = await Purchases.getProducts([programProductId(programId)], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
        if (!product) throw new Error(`No product for program ${programId}`);
        try {
          const { customerInfo } = await Purchases.purchaseStoreProduct(product);
          setInfo(customerInfo);
          return 'purchased';
        } catch (e) {
          if (isCancel(e)) return 'cancelled';
          throw e;
        }
      },
      restore: async () => {
        setInfo(await Purchases.restorePurchases());
      },
    };
  }, [configured, info, packages]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePurchases() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePurchases must be used inside PurchasesProvider');
  return ctx;
}
