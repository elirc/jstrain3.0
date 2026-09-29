import { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Hook to get the user's variant assignment for an experiment
 * and track conversion events.
 *
 * @param {string} experimentKey
 * @returns {{ variant: string|null, trackEvent: (eventType: string, metadata?: object) => void, loading: boolean }}
 */
export function useExperiment(experimentKey) {
  const { user } = useAuth();
  const [assignment, setAssignment] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setAssignment(null);
      setLoading(false);
      return;
    }

    api.post('/experiments/assign', { experimentKey })
      .then((data) => setAssignment(data))
      .catch(() => setAssignment(null))
      .finally(() => setLoading(false));
  }, [experimentKey, user]);

  const trackEvent = useCallback(
    (eventType, metadata = {}) => {
      if (!assignment) return;
      api.post('/experiments/track', {
        experimentId: assignment.experimentId,
        variantId: assignment.variantId,
        eventType,
        metadata,
      }).catch(() => {});
    },
    [assignment]
  );

  return {
    variant: assignment?.variantKey || null,
    trackEvent,
    loading,
  };
}
