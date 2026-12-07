import { AgentInitError } from '../errors.js';
import { loadRegistry, type Registry } from '../registry/load.js';
import {
  loadMergedRegistry,
  type TeamFragmentIssue,
  type TeamRegistryResult,
} from '../registry/load-team.js';
import type { RegistryProblem } from '../registry/check.js';
import type { ResolvedSelection } from '../registry/resolve.js';
import type { Logger } from '../ui/logger.js';

export interface LoadProjectRegistryOptions {
  readonly projectRoot: string;
  readonly registryDir?: string;
  /** Wall clock for team content checks (`YYYY-MM-DD` UTC). */
  readonly now?: Date;
}

/**
 * Bundled registry plus `.agentinit/fragments` for `projectRoot`.
 * Callers that must fail on invalid team files use `requireValidTeamRegistry`.
 */
export async function loadProjectRegistry(
  options: LoadProjectRegistryOptions,
): Promise<TeamRegistryResult> {
  const bundled =
    options.registryDir === undefined
      ? await loadRegistry()
      : await loadRegistry(options.registryDir);
  return loadMergedRegistry(bundled, options.projectRoot, utcDateString(options.now ?? new Date()));
}

/** Exit `1` when any team fragment failed to load or validate. */
export function requireValidTeamRegistry(result: TeamRegistryResult): Registry {
  if (result.errors.length > 0) {
    throw teamFragmentLoadError(result.errors);
  }
  return result.registry;
}

export function teamFragmentLoadError(errors: readonly TeamFragmentIssue[]): AgentInitError {
  return new AgentInitError(formatTeamFragmentIssues(errors));
}

export function formatTeamFragmentIssues(errors: readonly TeamFragmentIssue[]): string {
  return errors.map((issue) => `${issue.path}: ${issue.message}`).join('\n');
}

export function logTeamFragmentWarnings(
  logger: Logger,
  warnings: readonly RegistryProblem[],
): void {
  for (const warning of warnings) {
    logger.warn(`${warning.path}: ${warning.message}`);
  }
}

/**
 * Team fragments that will land in this write: selected rules, plus workflows
 * when workflows are enabled. Matches the TTY report and the review card.
 */
export function countResolvedTeamFragments(
  resolved: ResolvedSelection,
  includeWorkflows: boolean,
): number {
  let count = 0;
  for (const fragment of resolved.fragments) {
    if (fragment.source === 'team') count += 1;
  }
  if (!includeWorkflows) return count;
  for (const fragment of resolved.workflows) {
    if (fragment.source === 'team') count += 1;
  }
  return count;
}

export function teamFragmentsLine(count: number): string | undefined {
  if (count <= 0) return undefined;
  const noun = count === 1 ? 'team fragment' : 'team fragments';
  return `Including ${formatCount(count)} ${noun}`;
}

export function utcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}
