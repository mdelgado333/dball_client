// Apple / Google in-app purchases through RevenueCat.
//
// App Store Connect / RevenueCat setup this code expects:
//   * Entitlement  "vert"  -> unlocks every program (DBALL Vert). The bundle products
//     are attached to both "vert" and "academy". See lib/entitlements.ts.
//   * Offering "default" with packages $rc_monthly, $rc_three_month, $rc_annual
//     (products dball_vert_monthly, dball_vert_quarterly, dball_vert_annual, in the
//     single "DBALL" subscription group shared with Academy and the bundle).
//   * One non-consumable per program: dball_program_<program id with _ for ->
//     e.g. dball_program_painkillers, dball_program_2_foot_intermediate.
//
// Without EXPO_PUBLIC_REVENUECAT_IOS_KEY (or in Expo Go) `configured` is false and
// context/Session falls back to dev-only switches, so development builds keep
// working until the store is set up.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import Purchases, { CustomerInfo, PRODUCT_CATEGORY, PURCHASES_ERROR_CODE, PurchasesPackage } from 'react-native-purchases';
import { supabase } from '../lib/supabase';
import { captureHandled } from '../lib/sentry';
import { PlanId } from '../lib/plans';
import { ActivePlan, PACKAGE_FOR_PLAN, deriveAccess, programProductId } from '../lib/entitlements';

export { ENTITLEMENT, programProductId } from '../lib/entitlements';
export type { ActivePlan } from '../lib/entitlements';

// Expo Go has no StoreKit, so purchases only run in development / store builds.
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const API_KEY = IN_EXPO_GO
  ? undefined
  : Platform.select({
      ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
      android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
    });

export type PurchaseResult = 'purchased' | 'cancelled';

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
// Ask to Buy / deferred payments: waiting on a parent, not a failure.
const isPending = (e: unknown) =>
  !!(e && typeof e === 'object' && 'code' in e && (e as { code?: string }).code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR);

/** Reports store errors except the user backing out of the purchase sheet. */
const report = (e: unknown, area: string) => {
  if (!isCancel(e) && !isPending(e)) captureHandled(e, `purchases.${area}`);
};

export function PurchasesProvider({ children }: { children: React.ReactNode }) {
  const [configured, setConfigured] = useState(false);
  const [info, setInfo] = useState<CustomerInfo | null>(null);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);

  useEffect(() => {
    if (!API_KEY) return;
    Purchases.configure({ apiKey: API_KEY });
    setConfigured(true);

    Purchases.addCustomerInfoUpdateListener(setInfo);
    Purchases.getCustomerInfo().then(setInfo).catch((e) => report(e, 'customer-info'));
    Purchases.getOfferings()
      .then((o) => setPackages(o.current?.availablePackages ?? []))
      .catch((e) => report(e, 'offerings'));

    // Tie purchases to the Supabase user so they follow the account across devices.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) Purchases.logIn(session.user.id).then((r) => setInfo(r.customerInfo)).catch((e) => report(e, 'log-in'));
      // logOut rejects when the RevenueCat user is already anonymous; nothing to report.
      else Purchases.logOut().then(setInfo).catch(() => {});
    });
    return () => {
      Purchases.removeCustomerInfoUpdateListener(setInfo);
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<PurchasesState>(() => {
    const pkg = (plan: PlanId) => packages.find((p) => p.identifier === PACKAGE_FOR_PLAN[plan]);

    return {
      configured,
      ...deriveAccess(info),
      priceFor: (plan) => pkg(plan)?.product.priceString,
      purchasePlan: async (plan) => {
        const p = pkg(plan);
        if (!p) throw captureHandled(new Error(`No package for plan ${plan}`), 'purchases.plan');
        try {
          const { customerInfo } = await Purchases.purchasePackage(p);
          setInfo(customerInfo);
          return 'purchased';
        } catch (e) {
          if (isCancel(e)) return 'cancelled';
          report(e, 'plan');
          throw e;
        }
      },
      purchaseProgram: async (programId) => {
        const [product] = await Purchases.getProducts([programProductId(programId)], PRODUCT_CATEGORY.NON_SUBSCRIPTION).catch(
          (e) => {
            throw captureHandled(e, 'purchases.program-products');
          }
        );
        if (!product) throw captureHandled(new Error(`No product for program ${programId}`), 'purchases.program');
        try {
          const { customerInfo } = await Purchases.purchaseStoreProduct(product);
          setInfo(customerInfo);
          return 'purchased';
        } catch (e) {
          if (isCancel(e)) return 'cancelled';
          report(e, 'program');
          throw e;
        }
      },
      restore: async () => {
        try {
          setInfo(await Purchases.restorePurchases());
        } catch (e) {
          report(e, 'restore');
          throw e;
        }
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
