import db from '../db/connection.js';
import { isInRollout } from './hashService.js';

/**
 * Evaluate a single feature flag for a given user context.
 *
 * Evaluation order:
 *   1. Kill switch  → FORCE OFF (overrides everything)
 *   2. Flag enabled → if disabled, return default
 *   3. Targeting rules → evaluate user attributes against rules
 *   4. Rollout %   → consistent hash bucketing
 *   5. Return default value
 *
 * @param {string} flagKey
 * @param {{ id?: number, email?: string, plan?: string, country?: string }} userContext
 * @returns {{ enabled: boolean, reason: string }}
 */
export function evaluateFlag(flagKey, userContext = {}) {
  const flag = db.prepare('SELECT * FROM flags WHERE key = ?').get(flagKey);

  if (!flag) {
    return { enabled: false, reason: 'flag_not_found' };
  }

  // 1. Kill switch — overrides everything
  if (flag.kill_switch) {
    return { enabled: false, reason: 'kill_switch' };
  }

  // 2. Flag enabled check
  if (!flag.enabled) {
    return { enabled: false, reason: 'flag_disabled' };
  }

  // 3. Targeting rules (if any exist, ALL must match)
  const rules = db.prepare('SELECT * FROM flag_rules WHERE flag_id = ?').all(flag.id);
  if (rules.length > 0) {
    const rulesMatch = evaluateRules(rules, userContext);
    if (!rulesMatch) {
      return { enabled: false, reason: 'rules_not_matched' };
    }
  }

  // 4. Rollout percentage
  if (flag.rollout_percentage > 0 && flag.rollout_percentage < 100) {
    if (!userContext.id) {
      return { enabled: false, reason: 'no_user_for_rollout' };
    }
    const inRollout = isInRollout(flagKey, userContext.id, flag.rollout_percentage);
    return {
      enabled: inRollout,
      reason: inRollout ? 'in_rollout' : 'not_in_rollout',
    };
  }

  // 5. Default — flag is enabled with no further restrictions
  return { enabled: true, reason: 'enabled' };
}

/**
 * Evaluate all targeting rules against user context.
 * All rules must match (AND logic).
 */
export function evaluateRules(rules, userContext) {
  return rules.every((rule) => {
    const userValue = userContext[rule.attribute];
    if (userValue === undefined || userValue === null) return false;

    switch (rule.operator) {
      case 'eq':
        return String(userValue) === rule.value;
      case 'neq':
        return String(userValue) !== rule.value;
      case 'in':
        return rule.value.split(',').map((v) => v.trim()).includes(String(userValue));
      case 'gt':
        return Number(userValue) > Number(rule.value);
      case 'lt':
        return Number(userValue) < Number(rule.value);
      default:
        return false;
    }
  });
}

/**
 * Evaluate all flags for a user and return a map of flagKey → boolean.
 */
export function evaluateAllFlags(userContext = {}) {
  const flags = db.prepare('SELECT * FROM flags').all();
  const result = {};
  for (const flag of flags) {
    const evaluation = evaluateFlag(flag.key, userContext);
    result[flag.key] = evaluation;
  }
  return result;
}

/**
 * Log a flag change to the audit trail.
 */
export function logFlagChange(flagId, action, changedBy, oldValue, newValue) {
  db.prepare(
    `INSERT INTO flag_audit_log (flag_id, action, changed_by, old_value, new_value) VALUES (?, ?, ?, ?, ?)`
  ).run(flagId, action, changedBy, oldValue, newValue);
}
