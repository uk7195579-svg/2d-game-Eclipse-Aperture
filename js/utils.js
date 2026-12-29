/**
 * Reusable math and helper utilities.
 */

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function lerp(start, end, t) {
  return start + (end - start) * t;
}

export function randomRange(min, max) {
  return Math.random() * (max - min) + min;
}
