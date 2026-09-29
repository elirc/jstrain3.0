import db from '../db/connection.js';
import { fnv1a } from './hashService.js';

/**
 * Deterministically assign a user to an experiment variant.
 * If an assignment already exists, return it. Otherwise, use hashing
 * to bucket the user into a variant based on traffic percentages.
 */
export function assignBucket(experimentKey, userId) {
  const experiment = db.prepare('SELECT * FROM experiments WHERE key = ?').get(experimentKey);
  if (!experiment || experiment.status !== 'running') {
    return null;
  }

  // Check for existing assignment
  const existing = db.prepare(
    `SELECT ea.*, ev.key as variant_key, ev.name as variant_name
     FROM experiment_assignments ea
     JOIN experiment_variants ev ON ev.id = ea.variant_id
     WHERE ea.experiment_id = ? AND ea.user_id = ?`
  ).get(experiment.id, userId);

  if (existing) {
    return {
      experimentId: experiment.id,
      variantId: existing.variant_id,
      variantKey: existing.variant_key,
      variantName: existing.variant_name,
    };
  }

  // Deterministic bucketing
  const variants = db.prepare(
    'SELECT * FROM experiment_variants WHERE experiment_id = ? ORDER BY id'
  ).all(experiment.id);

  if (variants.length === 0) return null;

  const bucket = fnv1a(`experiment:${experimentKey}:${userId}`) % 100;
  let cumulative = 0;
  let assigned = variants[0]; // fallback

  for (const variant of variants) {
    cumulative += variant.traffic_percentage;
    if (bucket < cumulative) {
      assigned = variant;
      break;
    }
  }

  // Persist assignment
  db.prepare(
    'INSERT INTO experiment_assignments (experiment_id, user_id, variant_id) VALUES (?, ?, ?)'
  ).run(experiment.id, userId, assigned.id);

  return {
    experimentId: experiment.id,
    variantId: assigned.id,
    variantKey: assigned.key,
    variantName: assigned.name,
  };
}

/**
 * Track a metric event for an experiment variant.
 */
export function trackEvent(experimentId, variantId, userId, eventType, metadata = {}) {
  db.prepare(
    `INSERT INTO experiment_events (experiment_id, variant_id, user_id, event_type, metadata)
     VALUES (?, ?, ?, ?, ?)`
  ).run(experimentId, variantId, userId, eventType, JSON.stringify(metadata));
}

/**
 * Get experiment results with conversion rates and chi-squared significance.
 */
export function getResults(experimentId) {
  const variants = db.prepare(
    'SELECT * FROM experiment_variants WHERE experiment_id = ? ORDER BY id'
  ).all(experimentId);

  const results = variants.map((variant) => {
    const assignments = db.prepare(
      'SELECT COUNT(*) as count FROM experiment_assignments WHERE experiment_id = ? AND variant_id = ?'
    ).get(experimentId, variant.id).count;

    const conversions = db.prepare(
      `SELECT COUNT(DISTINCT user_id) as count FROM experiment_events
       WHERE experiment_id = ? AND variant_id = ? AND event_type = 'conversion'`
    ).get(experimentId, variant.id).count;

    const conversionRate = assignments > 0 ? conversions / assignments : 0;

    return {
      variantId: variant.id,
      variantKey: variant.key,
      variantName: variant.name,
      trafficPercentage: variant.traffic_percentage,
      assignments,
      conversions,
      conversionRate,
    };
  });

  // Chi-squared significance test (comparing each variant against control)
  const control = results[0];
  const significance = results.slice(1).map((variant) => {
    const chiSquared = computeChiSquared(control, variant);
    // p < 0.05 threshold for 1 degree of freedom is 3.841
    return {
      variantKey: variant.variantKey,
      chiSquared,
      significant: chiSquared > 3.841,
    };
  });

  return { results, significance };
}

/**
 * Compute chi-squared statistic between control and variant.
 */
function computeChiSquared(control, variant) {
  const a = control.conversions;
  const b = control.assignments - control.conversions;
  const c = variant.conversions;
  const d = variant.assignments - variant.conversions;
  const total = a + b + c + d;

  if (total === 0) return 0;

  // 2x2 chi-squared formula
  const numerator = total * Math.pow(a * d - b * c, 2);
  const denominator = (a + b) * (c + d) * (a + c) * (b + d);

  return denominator === 0 ? 0 : numerator / denominator;
}
