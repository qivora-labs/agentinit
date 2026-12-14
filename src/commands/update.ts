import { rename, rm, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import type { Writable } from 'node:stream';
import { formatCliVersionNotice } from '../cli-compat.js';
import type { RunContext } from '../context.js';
import { INIT_FIX } from '../doctor/checks.js';
import { AgentInitError, NewerUnreadableManifestError } from '../errors.js';
import { CANCELLED } from '../exit-codes.js';
import {
  MANIFEST_PATH,
  readManifest,
  serializeManifest,
  withPreservedExtras,
  type Manifest,
} from '../io/manifest.js';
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
  manifestBody,
  syncFromManifest,
  type SyncOptions,
  type SyncResult,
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
  const changes = fragmentChanges(previousFragments, fragmentVersions(result.resolved));

  // Sync skips apply when files are unchanged; still persist bumped versions
  // so the next `update` does not re-list the same Rule updates.
  if (
    result.kind === 'up-to-date' &&
    changes.length > 0 &&
    !ctx.dryRun
  ) {
    await writeFragmentVersions(ctx.cwd, manifest, result, options);
  }

  return emitSyncReport(syncCtx, logger, options, result, { fragmentChanges: changes });
}

async function writeFragmentVersions(
  root: string,
  previous: Manifest,
  result: SyncResult,
  options: SyncOptions,
): Promise<void> {
  const body = withPreservedExtras(
    manifestBody(
      result.profile,
      result.resolved,
      result.excluded,
      result.workflows,
      result.copilotInline,
    ),
    previous,
  );
  const next: Manifest = { ...body, files: previous.files };
  const absolute = path.join(root, MANIFEST_PATH);
  const tmp = path.join(path.dirname(absolute), `.agentinit-manifest-${String(process.pid)}.tmp`);
  options.onAtomicWrite?.(true);
  try {
    await writeFile(tmp, serializeManifest(next), 'utf8');
    if (options.shouldStop?.() === true) {
      throw new AgentInitError('Interrupted.', { exitCode: CANCELLED });
    }
    await rename(tmp, absolute);
  } catch (error) {
    try {
      await rm(tmp, { force: true });
    } catch {
      // The original error is the one the caller needs.
    }
    throw error;
  } finally {
    options.onAtomicWrite?.(false);
  }
}
