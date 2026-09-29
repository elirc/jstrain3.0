/**
 * Deterministic hashing service using FNV-1a algorithm.
 *
 * FNV-1a produces a well-distributed 32-bit hash. We use it to assign users
 * to rollout buckets so that the same user always gets the same bucket for
 * a given flag key, and expanding the rollout percentage only adds new users
 * without removing anyone already included.
 */

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * FNV-1a hash of a string, returning a 32-bit unsigned integer.
 */
export function fnv1a(str) {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    // Multiply by prime, keep within 32-bit unsigned range
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Given a flag key and a user id, return a bucket number 0-99.
 * The same inputs always produce the same bucket.
 */
export function getBucket(flagKey, userId) {
  const input = `${flagKey}:${userId}`;
  return fnv1a(input) % 100;
}

/**
 * Determine whether a user is within the rollout percentage for a flag.
 * A user in the 10% rollout will still be in the 25% rollout — the bucket
 * number stays the same, only the threshold moves.
 */
export function isInRollout(flagKey, userId, percentage) {
  if (percentage <= 0) return false;
  if (percentage >= 100) return true;
  return getBucket(flagKey, userId) < percentage;
}
