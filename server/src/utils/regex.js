/**
 * Escapes regex metacharacters so user search queries are matched literally.
 */
export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
