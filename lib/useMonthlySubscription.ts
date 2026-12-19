// One-tap monthly subscription, for paywalls inside a program (program upsell, unlock
// sheet): fewer screens than the 3-plan paywall, which stays on the Explore banner
// and Perfil.
import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSession } from '../context/Session';
import { usePurchases, PurchaseResult } from '../context/Purchases';
import { PaywallSource, trackPurchase } from './analytics';

export function useMonthlySubscription(source: PaywallSource) {
  const { t } = useTranslation();
  const { subscribe } = useSession();
  const { configured, priceFor } = usePurchases();
  const [busy, setBusy] = useState(false);

  /** Store price once offerings load ("9,99 €"), else the list price. */
  const price = priceFor('monthly') ?? t('unlock.option-full-price');

  const run = async (): Promise<PurchaseResult | undefined> => {
    if (busy) return undefined;
    setBusy(true);
    try {
      return await trackPurchase({ product: 'subscription', line: 'vert', plan: 'monthly', source, mock: !configured }, () =>
        subscribe('monthly')
      );
    } catch {
      Alert.alert(t('paywall.error-title'), t('paywall.error-text'));
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  return { price, busy, run };
}
