// Keeps the `units` property (metric / imperial) on every PostHog event equal to the
// units the app shows: the regional default, a restored choice, or a switch in Ajustes.
// The explicit `units-changed` event is tracked in Ajustes itself.
import { useEffect } from 'react';
import { useUnits } from './units';
import { setAnalyticsUnits } from './analytics';

export function useAnalyticsUnits() {
  const units = useUnits();
  useEffect(() => setAnalyticsUnits(units), [units]);
}
