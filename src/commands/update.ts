import type { Writable } from 'node:stream';
import { formatCliVersionNotice } from '../cli-compat.js';
import type { RunContext } from '../context.js';
import { INIT_FIX } from '../doctor/checks.js';
import { AgentInitError, NewerUnreadableManifestError } from '../errors.js';
import { readManifest, type Manifest } from '../io/manifest.js';
import { fragmentChanges } from '../registry/fragment-changes.js';
import type { Logger } from '../ui/logger.js';
import type { Prompter } from '../ui/prompter.js';
import {
  loadProjectRegistry,
  logTeamFragmentWarnings,
  requireValidTeamRegistry,
} from './load-project-registry.js';
import {
  emitSyncReport,
  fragmentVersions,
  syncFromManifest,
  type SyncOptions,
} from './sync.js';
import pkg from '../../package.json' with { type: 'json' };

export interface UpdateOptions extends SyncOptions {
  readonly registryDir?: string;
  readonly stdout?: Writable;
  readonly prompter?: Prompter;
}

/**
 * Non-interactive re-sync from the manifest (identity transform). Never
 * prompts: edited files are skipped like `--yes`; `--force` still backs up.
 * Lists fragment version changes since the last run (PRD §6.6).
 */
export async function update(
  ctx: RunContext,
  logger: Logger,
  options: UpdateOptions = {},
): Promise<number> {
  // Always non-interactive, even on a TTY without `--yes`.
  const syncCtx: RunContext = { ...ctx, yes: true, isInteractive: false };

  const loaded = await loadProjectRegistry({
    projectRoot: ctx.cwd,
    ...(options.registryDir === undefined ? {} : { registryDir: options.registryDir }),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
  const registry = requireValidTeamRegistry(loaded);
  logTeamFragmentWarnings(logger, loaded.warnings);

  let manifest: Manifest | null;
  try {
    manifest = await readManifest(ctx.cwd, pkg.version);
  } catch (error) {
    if (error instanceof NewerUnreadableManifestError) {
      logger.warn(formatCliVersionNotice(error.manifestVersion, pkg.version));
    }
    throw error;
  }
  if (manifest === null) {
    throw new AgentInitError('Not initialized.', { hint: INIT_FIX });
  }

  const previousFragments = { ...manifest.fragments };
  const result = await syncFromManifest(
    syncCtx,
    logger,
    registry,
    manifest,
    (saved) => saved,
    options,
  );
  // A fragment-only version bump with no file change is saved by the sync core,
  // so the next `update` does not re-list the same Rule updates.
  const changes = fragmentChanges(previousFragments, fragmentVersions(result.resolved));

  return emitSyncReport(syncCtx, logger, options, result, { fragmentChanges: changes });
}
