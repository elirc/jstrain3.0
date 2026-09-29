import { useExperiment } from './useExperiment.js';

/**
 * Renders children only if the user is assigned to the specified variant.
 *
 * <ExperimentVariant experiment="rec-algo" variant="control">
 *   <BasicRecommendations />
 * </ExperimentVariant>
 * <ExperimentVariant experiment="rec-algo" variant="variant_a">
 *   <MLRecommendations />
 * </ExperimentVariant>
 */
export default function ExperimentVariant({ experiment, variant, children }) {
  const { variant: assignedVariant, loading } = useExperiment(experiment);

  if (loading) return null;
  if (assignedVariant !== variant) return null;

  return children;
}
