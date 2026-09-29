import { useFlags } from './FeatureFlagProvider.jsx';

/**
 * Hook to check if a feature flag is enabled.
 * @param {string} flagKey
 * @returns {boolean}
 */
export function useFeatureFlag(flagKey) {
  const { getFlag } = useFlags();
  return getFlag(flagKey);
}
