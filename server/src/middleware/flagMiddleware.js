import { evaluateAllFlags } from '../services/flagService.js';

/**
 * Middleware that evaluates all feature flags for the current user
 * and attaches the results to req.flags.
 */
export function attachFlags(req, res, next) {
  const userContext = req.user || {};
  req.flags = evaluateAllFlags(userContext);
  next();
}
