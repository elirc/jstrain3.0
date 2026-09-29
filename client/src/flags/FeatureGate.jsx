import { useFeatureFlag } from './useFeatureFlag.js';

/**
 * Renders children only if the given flag is enabled.
 * Otherwise renders fallback (if provided).
 *
 * <FeatureGate flag="express-checkout" fallback={<ClassicCheckout />}>
 *   <ExpressCheckout />
 * </FeatureGate>
 */
export default function FeatureGate({ flag, fallback = null, children }) {
  const isEnabled = useFeatureFlag(flag);
  return isEnabled ? children : fallback;
}
