import pkg from '../../package.json' with { type: 'json' };

function newerMinor(version: string): string {
  const [major, minor] = version.split('.').map(Number);
  if (major === undefined || minor === undefined || Number.isNaN(major) || Number.isNaN(minor)) {
    throw new Error(`Unexpected package version: ${version}`);
  }
  return `${String(major)}.${String(minor + 1)}.0`;
}

/** A CLI version one minor ahead of the running one, for "manifest from a newer CLI" tests. */
export const NEWER_CLI_VERSION: string = newerMinor(pkg.version);
