/**
 * Typical build / dependency / coverage folders skipped by layout and
 * convention scans. Dot-folders are skipped too, which also covers `.next`.
 */
export const IGNORED_DIRECTORIES = new Set([
  'node_modules',
  'dist',
  'build',
  '.next',
  'coverage',
]);

export function isSkippedDirectory(name: string): boolean {
  return name.startsWith('.') || IGNORED_DIRECTORIES.has(name);
}
