import { eq, lt, satisfies, valid } from 'semver';
import { compareText } from '../compare-text.js';
import {
  languageFamily,
  languageFamilyLabel,
  languageLabel,
} from '../language-family.js';
import { ownedRuleId } from '../owned-paths.js';
import type { PlanWarning } from '../plan/types.js';
import {
  formatFragmentChangeLine,
  fragmentChanges,
} from '../registry/fragment-changes.js';
import type { Language } from '../types.js';

/** Same command `init` prints for users who have not generated rules yet. */
export const INIT_FIX = 'npx @agentinit/cli init';

/** Fix for a `fragment-update` warning (PRD §6.5 / §6.6). */
export const UPDATE_FIX = 'npx @agentinit/cli update';

export const NO_ISSUES = 'No issues found.';

/** Fix text for an `edited` issue; kind depends on managed block vs rule vs workflow. */
export function editedFix(change: Pick<DriftChange, 'path' | 'blockId'>): string {
  if (change.blockId !== undefined) {
    return `Move your text outside the agentinit markers in ${change.path}, then run \`npx @agentinit/cli init\`.`;
  }
  const ruleId = ownedRuleId(change.path);
  if (ruleId !== undefined) {
    return `Run \`npx @agentinit/cli init\` and choose Backup & replace, or exclude ${ruleId} under Customize.`;
  }
  return `Run \`npx @agentinit/cli init\` and choose Backup & replace, or pass \`--no-workflows\`.`;
}

export const DOCTOR_ISSUE_KINDS = [
  'not-initialized',
  'manifest-invalid',
  'team-fragment-invalid',
  'missing',
  'edited',
  'outdated',
  'rules-update',
  'fragment-update',
  'unmanaged',
  'stale',
  'unselected',
  'language-changed',
  'package-removed',
  'unsupported-version',
  'always-on-tokens',
  'legacy-file',
] as const;

export type DoctorIssueKind = (typeof DOCTOR_ISSUE_KINDS)[number];

export type DoctorSeverity = 'error' | 'warning';

export interface DoctorIssue {
  readonly kind: DoctorIssueKind;
  readonly severity: DoctorSeverity;
  /** Project-relative path, or `path#blockId` for one managed block. */
  readonly path?: string;
  readonly message: string;
  readonly fix: string;
}

export interface DoctorReport {
  readonly ok: boolean;
  readonly issues: readonly DoctorIssue[];
  /** Non-issue messages (for example a CLI version mismatch header). */
  readonly notices: readonly string[];
}

export const DOCTOR_CHECK_IDS = [
  'manifest',
  'managed-files',
  'fragment-versions',
  'detected-packages',
  'package-versions',
  'token-budget',
  'legacy-files',
] as const;

export type DoctorCheckId = (typeof DOCTOR_CHECK_IDS)[number];

/** TTY checklist row from PRD §6.5. Painting stays in `ui/`. */
export interface DoctorCheck {
  readonly id: DoctorCheckId;
  readonly label: string;
  readonly ok: boolean;
  readonly issues: readonly DoctorIssue[];
}

const CHECK_LABEL: Record<DoctorCheckId, string> = {
  manifest: 'manifest',
  'managed-files': 'managed files',
  'fragment-versions': 'fragment versions',
  'detected-packages': 'detected packages',
  'package-versions': 'package versions',
  'token-budget': 'token budget',
  'legacy-files': 'legacy files',
};

const CHECK_FOR_KIND: Record<DoctorIssueKind, DoctorCheckId> = {
  'not-initialized': 'manifest',
  'manifest-invalid': 'manifest',
  'team-fragment-invalid': 'manifest',
  missing: 'managed-files',
  edited: 'managed-files',
  outdated: 'managed-files',
  'rules-update': 'managed-files',
  'fragment-update': 'fragment-versions',
  unmanaged: 'managed-files',
  stale: 'managed-files',
  unselected: 'detected-packages',
  'language-changed': 'detected-packages',
  'package-removed': 'package-versions',
  'unsupported-version': 'package-versions',
  'always-on-tokens': 'token-budget',
  'legacy-file': 'legacy-files',
};

/**
 * Default severity per issue kind (PRD §6.5). A new kind must pick a severity —
 * the `never` branch fails the typecheck until it does.
 * `missing`, `unselected`, and leftover-workflow `stale` stay `error` here;
 * callers override to `warning` when CLI versions differ (passed via
 * `issue(..., { severity })`).
 */
const SEVERITY_FOR_KIND = {
  'not-initialized': 'error',
  'manifest-invalid': 'error',
  'team-fragment-invalid': 'error',
  missing: 'error',
  edited: 'error',
  outdated: 'error',
  'rules-update': 'warning',
  'fragment-update': 'warning',
  unmanaged: 'error',
  stale: 'error',
  unselected: 'error',
  'language-changed': 'error',
  'package-removed': 'error',
  'unsupported-version': 'error',
  'always-on-tokens': 'warning',
  'legacy-file': 'warning',
} as const satisfies Record<DoctorIssueKind, DoctorSeverity>;

function severityFor(kind: DoctorIssueKind): DoctorSeverity {
  switch (kind) {
    case 'not-initialized':
    case 'manifest-invalid':
    case 'team-fragment-invalid':
    case 'missing':
    case 'edited':
    case 'outdated':
    case 'rules-update':
    case 'fragment-update':
    case 'unmanaged':
    case 'stale':
    case 'unselected':
    case 'language-changed':
    case 'package-removed':
    case 'unsupported-version':
    case 'always-on-tokens':
    case 'legacy-file':
      return SEVERITY_FOR_KIND[kind];
    default: {
      const unexpected: never = kind;
      throw new Error(`Unhandled doctor issue kind: ${String(unexpected)}`);
    }
  }
}

/**
 * A slice of `Change` from `computeChanges`. This module cannot import `io/`.
 * `blockMissing` is set by the command when a planned block is absent from the
 * file (`conflict-edited` if recorded, `conflict-unmanaged` if never recorded).
 * `conflict-unmanaged` with a `blockId` is also treated as missing even without
 * the flag — that is how classifyBlock labels a new block on an existing file.
 */
export interface DriftChange {
  readonly kind:
    | 'create'
    | 'update'
    | 'unchanged'
    | 'conflict-unmanaged'
    | 'conflict-edited'
    | 'delete-stale';
  readonly path: string;
  readonly blockId?: string;
  readonly blockMissing?: boolean;
}

export interface NamedFragment {
  readonly id: string;
  readonly name: string;
}

/** A selected framework or library, reduced to the fields the package checks need. */
export interface CheckedFragment {
  readonly id: string;
  readonly name: string;
  readonly packages: readonly string[];
  readonly appliesTo: Readonly<Record<string, string>>;
}

/** Running CLI vs the version that wrote the manifest (`rules-update`, `unselected`, `missing`). */
export interface DoctorCliVersions {
  readonly running: string;
  readonly manifest: string;
}

/** Saved vs currently detected language; omit when there is no detection draft. */
export interface DoctorLanguageInput {
  readonly saved: Language;
  readonly detected: Language;
}

export interface TeamFragmentProblem {
  readonly path: string;
  readonly message: string;
}

export interface DoctorInput {
  readonly initialized: boolean;
  readonly changes: readonly DriftChange[];
  readonly unselected: readonly NamedFragment[];
  readonly fragments: readonly CheckedFragment[];
  readonly packages: Readonly<Record<string, string | null>>;
  readonly warnings: readonly PlanWarning[];
  readonly legacyFiles: readonly string[];
  readonly cliVersions: DoctorCliVersions;
  /**
   * Keys from `manifest.files` (`path` or `path#blockId`). Distinguishes a
   * deleted recorded output (error) from a path that is new in this CLI (warning
   * when versions differ).
   */
  readonly manifestFiles: ReadonlySet<string>;
  readonly language?: DoctorLanguageInput;
  /** Invalid `.agentinit/fragments` files; other checks still use valid team fragments. */
  readonly teamFragmentErrors?: readonly TeamFragmentProblem[];
  /** Manifest `fragments` map (id → version) when the project was last written. */
  readonly manifestFragments?: Readonly<Record<string, string>>;
  /** Resolved fragment versions from the current registry (same shape). */
  readonly resolvedFragments?: Readonly<Record<string, string>>;
}

const GROUP_TITLE: Record<DoctorIssueKind, string> = {
  'not-initialized': 'Not initialized',
  'manifest-invalid': 'Invalid manifest',
  'team-fragment-invalid': 'Invalid team fragment',
  missing: 'Missing',
  edited: 'Edited',
  outdated: 'Out of date',
  'rules-update': 'Rules update',
  'fragment-update': 'Fragment update',
  unmanaged: 'Unmanaged',
  stale: 'Stale',
  unselected: 'Not selected',
  'language-changed': 'Language changed',
  'package-removed': 'Package removed',
  'unsupported-version': 'Unsupported version',
  'always-on-tokens': 'Always-on budget',
  'legacy-file': 'Legacy files',
};

const TEAM_FRAGMENT_FIX = 'Fix the team fragment file, then re-run `npx @agentinit/cli doctor`.';

/**
 * A project with no supported framework is not an issue (PRD §3.6).
 * An empty framework list is simply omitted; nothing here turns that into an issue.
 * Without a manifest, later checks are skipped so every detected package is not reported.
 */
export function collectDoctorIssues(input: DoctorInput): DoctorIssue[] {
  const teamIssues = checkTeamFragments(input.teamFragmentErrors ?? []);
  if (!input.initialized) return [...teamIssues, notInitializedIssue()];
  return [
    ...teamIssues,
    ...checkChanges(input.changes, input.cliVersions, input.manifestFiles),
    ...checkFragmentUpdates(input.manifestFragments ?? {}, input.resolvedFragments ?? {}),
    ...checkUnselected(input.unselected, input.cliVersions),
    ...checkLanguageChange(input.language),
    ...checkFragmentPackages(input.fragments, input.packages),
    ...checkAlwaysOn(input.warnings),
    ...checkLegacy(input.legacyFiles),
  ];
}

/**
 * `ok` is true when there are no error-severity issues (warnings are fine).
 * With `strict: true`, warnings also make `ok` false (PRD §6.5 `--strict`);
 * each issue's `severity` field is unchanged.
 */
export function doctorReport(
  issues: readonly DoctorIssue[],
  notices: readonly string[] = [],
  options: { readonly strict?: boolean } = {},
): DoctorReport {
  const hasError = issues.some((issue) => issue.severity === 'error');
  const hasWarning = issues.some((issue) => issue.severity === 'warning');
  const ok = options.strict === true ? !hasError && !hasWarning : !hasError;
  return {
    ok,
    issues,
    notices,
  };
}

export function countBySeverity(issues: readonly DoctorIssue[]): {
  readonly errors: number;
  readonly warnings: number;
} {
  let errors = 0;
  let warnings = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errors += 1;
    else warnings += 1;
  }
  return { errors, warnings };
}

/**
 * Six checks from PRD §6.5. Issues are grouped under the check they fail;
 * a check with no matching issue is a pass.
 * Without a manifest, later checks never ran — list only the failed manifest row.
 */
export function doctorChecklist(issues: readonly DoctorIssue[]): DoctorCheck[] {
  // Without a usable manifest, later checks never ran — list only the failed row
  // (plus any team-fragment-invalid issues under the same check group).
  const blocking = issues.filter(
    (issue) => issue.kind === 'not-initialized' || issue.kind === 'manifest-invalid',
  );
  if (blocking.length > 0) {
    const manifestIssues = issues.filter(
      (issue) =>
        issue.kind === 'not-initialized' ||
        issue.kind === 'manifest-invalid' ||
        issue.kind === 'team-fragment-invalid',
    );
    return [
      {
        id: 'manifest',
        label: CHECK_LABEL.manifest,
        ok: false,
        issues: manifestIssues,
      },
    ];
  }

  const byCheck = new Map<DoctorCheckId, DoctorIssue[]>();
  for (const id of DOCTOR_CHECK_IDS) byCheck.set(id, []);
  for (const issue of issues) {
    const bucket = byCheck.get(CHECK_FOR_KIND[issue.kind]);
    if (bucket === undefined) continue;
    bucket.push(issue);
  }
  return DOCTOR_CHECK_IDS.map((id) => {
    const checkIssues = byCheck.get(id) ?? [];
    return {
      id,
      label: CHECK_LABEL[id],
      ok: checkIssues.length === 0,
      issues: checkIssues,
    };
  });
}

export function issuesFoundMessage(errors: number, warnings: number): string {
  const parts: string[] = [];
  if (errors === 1) parts.push('1 error');
  else if (errors > 1) parts.push(`${String(errors)} errors`);
  if (warnings === 1) parts.push('1 warning');
  else if (warnings > 1) parts.push(`${String(warnings)} warnings`);
  if (parts.length === 0) return NO_ISSUES;
  return `${parts.join(', ')} found.`;
}

/** Groups issues by kind, in first-seen order, with a fix command on every issue. */
export function formatDoctorReport(issues: readonly DoctorIssue[]): string {
  if (issues.length === 0) return NO_ISSUES;
  const groups: { title: string; issues: DoctorIssue[] }[] = [];
  const index = new Map<DoctorIssueKind, number>();
  for (const issue of issues) {
    let slot = index.get(issue.kind);
    if (slot === undefined) {
      slot = groups.length;
      index.set(issue.kind, slot);
      groups.push({ title: GROUP_TITLE[issue.kind], issues: [] });
    }
    const group = groups[slot];
    if (group === undefined) continue;
    group.issues.push(issue);
  }
  return groups.map(formatGroup).join('\n\n');
}

export function notInitializedIssue(): DoctorIssue {
  return issue('not-initialized', { message: 'Not initialized', fix: INIT_FIX });
}

/** Corrupt or unreadable manifest; `detail` is the parse/read error message. */
export function manifestInvalidIssue(detail: string, fix: string): DoctorIssue {
  return issue('manifest-invalid', { message: detail, fix });
}

/** One issue per invalid `.agentinit/fragments` file (PRD §6.5). */
export function checkTeamFragments(
  errors: readonly TeamFragmentProblem[],
): DoctorIssue[] {
  return errors.map((error) =>
    issue('team-fragment-invalid', {
      path: error.path,
      message: error.message,
      fix: TEAM_FRAGMENT_FIX,
    }),
  );
}

export function checkChanges(
  changes: readonly DriftChange[],
  cliVersions: DoctorCliVersions,
  manifestFiles: ReadonlySet<string>,
): DoctorIssue[] {
  const issues: DoctorIssue[] = [];
  for (const change of changes) {
    const next = issueForChange(change, cliVersions, manifestFiles);
    if (next !== undefined) issues.push(next);
  }
  return issues;
}

/**
 * Fragment ids whose version changed since the manifest was written. Added and
 * removed ids are covered by `unselected` / `stale`; only version bumps report
 * here (PRD §6.5). Independent of `rules-update` (file text vs rule versions).
 */
export function checkFragmentUpdates(
  previous: Readonly<Record<string, string>>,
  next: Readonly<Record<string, string>>,
): DoctorIssue[] {
  const issues: DoctorIssue[] = [];
  for (const change of fragmentChanges(previous, next)) {
    if (change.from === null || change.to === null) continue;
    issues.push(
      issue('fragment-update', {
        message: formatFragmentChangeLine(change),
        fix: UPDATE_FIX,
      }),
    );
  }
  return issues;
}

/**
 * Matching fragment not selected and not excluded. Error when CLI versions match;
 * warning when they differ so new coverage from a newer CLI does not fail unpinned CI.
 * When the running CLI is older than the manifest, the fix asks to upgrade doctor
 * (same directional split as `rulesUpdate`) instead of re-init with the older CLI.
 */
export function checkUnselected(
  fragments: readonly NamedFragment[],
  cliVersions: DoctorCliVersions,
): DoctorIssue[] {
  return fragments.map((fragment) => unselectedIssue(fragment, cliVersions));
}

function unselectedIssue(fragment: NamedFragment, cliVersions: DoctorCliVersions): DoctorIssue {
  if (!cliVersionsDiffer(cliVersions)) {
    return issue('unselected', {
      message: `${fragment.name} (${fragment.id}) matches this project and is not selected.`,
      fix: INIT_FIX,
    });
  }
  return unselectedVersionAware(fragment, cliVersions);
}

function unselectedVersionAware(
  fragment: NamedFragment,
  cliVersions: DoctorCliVersions,
): DoctorIssue {
  const running = cliVersions.running;
  const manifest = cliVersions.manifest;
  const runningValid = valid(running) !== null;
  const manifestValid = valid(manifest) !== null;
  if (runningValid && manifestValid && lt(running, manifest)) {
    return issue('unselected', {
      severity: 'warning',
      message: `${fragment.name} (${fragment.id}) matches this project under a newer agentinit (${manifest}).`,
      fix: `Run doctor with \`@agentinit/cli@${manifest}\` or newer.`,
    });
  }
  return issue('unselected', {
    severity: 'warning',
    message: `${fragment.name} (${fragment.id}) matches this project but was not selected under agentinit ${manifest}.`,
    fix: `npx @agentinit/cli@${running} init`,
  });
}

/**
 * Family only: `typescript` ↔ `typescript-strict` and `javascript` ↔ `javascript-jsdoc`
 * are preferences and do not produce an issue.
 */
export function checkLanguageChange(language: DoctorLanguageInput | undefined): DoctorIssue[] {
  if (language === undefined) return [];
  if (languageFamily(language.saved) === languageFamily(language.detected)) return [];
  const from = languageFamilyLabel(languageFamily(language.saved));
  const to = languageFamilyLabel(languageFamily(language.detected));
  return [
    issue('language-changed', {
      message: `Project language is now ${to} (manifest has ${from}; detected ${languageLabel(language.detected)}).`,
      fix: INIT_FIX,
    }),
  ];
}

/**
 * `null` means the package is installed but its version is unknown. That is not
 * "outside appliesTo": the range could not be checked.
 */
export function checkFragmentPackages(
  fragments: readonly CheckedFragment[],
  installed: Readonly<Record<string, string | null>>,
): DoctorIssue[] {
  const issues: DoctorIssue[] = [];
  for (const fragment of fragments) {
    const seen = new Set<string>();
    for (const packageName of fragment.packages) {
      seen.add(packageName);
      const next = packageIssue(fragment, packageName, installed);
      if (next !== undefined) issues.push(next);
    }
    const extras = Object.keys(fragment.appliesTo)
      .filter((packageName) => !seen.has(packageName))
      .sort(compareText);
    for (const packageName of extras) {
      const next = versionIssue(fragment, packageName, installed);
      if (next !== undefined) issues.push(next);
    }
  }
  return issues;
}

export function checkAlwaysOn(warnings: readonly PlanWarning[]): DoctorIssue[] {
  return warnings.map((warning) => {
    const tokens = tokenCount(warning.tokens);
    const limit = tokenCount(warning.limit);
    const domain =
      warning.domainTokens === undefined
        ? ''
        : ` (including ${tokenCount(warning.domainTokens)} in the project-domain block)`;
    return issue('always-on-tokens', {
      message: `Always-on content is ${tokens} tokens${domain}, over the ${limit} token budget.`,
      fix: `Reduce always-on rules below ${limit} tokens.`,
    });
  });
}

export function checkLegacy(paths: readonly string[]): DoctorIssue[] {
  return paths.map((filePath) =>
    issue('legacy-file', {
      path: filePath,
      message: `${filePath} still loads alongside the new rules.`,
      fix: `Remove ${filePath} if you no longer need it.`,
    }),
  );
}

function issue(
  kind: DoctorIssueKind,
  fields: {
    readonly message: string;
    readonly fix: string;
    readonly path?: string;
    /** Override when a kind's severity depends on inputs (e.g. version-aware `missing` / `unselected`). */
    readonly severity?: DoctorSeverity;
  },
): DoctorIssue {
  return {
    kind,
    severity: fields.severity ?? severityFor(kind),
    message: fields.message,
    fix: fields.fix,
    ...(fields.path === undefined ? {} : { path: fields.path }),
  };
}

function issueForChange(
  change: DriftChange,
  cliVersions: DoctorCliVersions,
  manifestFiles: ReadonlySet<string>,
): DoctorIssue | undefined {
  if (change.blockMissing === true) return missingBlock(change, cliVersions, manifestFiles);
  switch (change.kind) {
    case 'unchanged':
      return undefined;
    case 'create':
      return missingFile(change, cliVersions, manifestFiles);
    case 'conflict-edited':
      return edited(change);
    case 'update':
      return cliVersionsDiffer(cliVersions)
        ? rulesUpdate(change, cliVersions)
        : drifted(change, 'outdated', 'does not match the generated rules');
    case 'conflict-unmanaged':
      // classifyBlock: planned block absent and never in manifest.files.
      if (change.blockId !== undefined) {
        return missingBlock(change, cliVersions, manifestFiles);
      }
      return drifted(change, 'unmanaged', 'is not managed');
    case 'delete-stale':
      return staleIssue(change, cliVersions);
  }
}

/**
 * Planned path absent on disk. Warning when CLI versions differ and the key was
 * never recorded — a newer CLI's new output must not fail unpinned CI. A key
 * present in `manifest.files` that was deleted stays an error.
 */
function missingFile(
  change: DriftChange,
  cliVersions: DoctorCliVersions,
  manifestFiles: ReadonlySet<string>,
): DoctorIssue {
  const key = location(change);
  if (cliVersionsDiffer(cliVersions) && !manifestFiles.has(key)) {
    return missingVersionAware(change, cliVersions, change.path);
  }
  return issue('missing', {
    path: key,
    message: `${change.path} is missing.`,
    fix: INIT_FIX,
  });
}

function missingBlock(
  change: DriftChange,
  cliVersions: DoctorCliVersions,
  manifestFiles: ReadonlySet<string>,
): DoctorIssue {
  const key = location(change);
  const blockId = change.blockId ?? 'unknown';
  if (cliVersionsDiffer(cliVersions) && !manifestFiles.has(key)) {
    return missingVersionAware(change, cliVersions, `${change.path} managed block "${blockId}"`);
  }
  return issue('missing', {
    path: key,
    message: `${change.path} is missing managed block "${blockId}".`,
    fix: INIT_FIX,
  });
}

function missingVersionAware(
  change: DriftChange,
  cliVersions: DoctorCliVersions,
  subject: string,
): DoctorIssue {
  const running = cliVersions.running;
  const manifest = cliVersions.manifest;
  const runningValid = valid(running) !== null;
  const manifestValid = valid(manifest) !== null;
  if (runningValid && manifestValid && lt(running, manifest)) {
    return issue('missing', {
      severity: 'warning',
      path: location(change),
      message: `${subject} is expected under a newer agentinit (${manifest}).`,
      fix: `Run doctor with \`@agentinit/cli@${manifest}\` or newer.`,
    });
  }
  return issue('missing', {
    severity: 'warning',
    path: location(change),
    message: `${subject} is new in agentinit ${running} and hasn't been generated yet.`,
    fix: `npx @agentinit/cli@${running} init`,
  });
}

function edited(change: DriftChange): DoctorIssue {
  const blockId = change.blockId;
  const message =
    blockId === undefined
      ? `${change.path} was edited by hand.`
      : `${change.path} managed block "${blockId}" was edited by hand.`;
  return issue('edited', { path: location(change), message, fix: editedFix(change) });
}

/**
 * Leftover `.windsurf/workflows/` and `.github/prompts/` files from an older
 * CLI are `stale`. Warning when CLI versions differ so unpinned CI does not
 * fail before `init`; error when versions match.
 */
function staleIssue(change: DriftChange, cliVersions: DoctorCliVersions): DoctorIssue {
  if (cliVersionsDiffer(cliVersions) && isLeftoverMigratedSlashFile(change.path)) {
    return staleVersionAware(change, cliVersions);
  }
  return drifted(change, 'stale', 'is no longer generated');
}

function isLeftoverMigratedSlashFile(filePath: string): boolean {
  if (filePath.startsWith('.windsurf/workflows/') && filePath.endsWith('.md')) return true;
  return filePath.startsWith('.github/prompts/') && filePath.endsWith('.prompt.md');
}

function staleVersionAware(change: DriftChange, cliVersions: DoctorCliVersions): DoctorIssue {
  const running = cliVersions.running;
  const manifest = cliVersions.manifest;
  const runningValid = valid(running) !== null;
  const manifestValid = valid(manifest) !== null;
  if (runningValid && manifestValid && lt(running, manifest)) {
    return issue('stale', {
      severity: 'warning',
      path: location(change),
      message: `${change.path} is a leftover workflow under a newer agentinit (${manifest}).`,
      fix: `Run doctor with \`@agentinit/cli@${manifest}\` or newer.`,
    });
  }
  return issue('stale', {
    severity: 'warning',
    path: location(change),
    message: `${change.path} is a leftover workflow from agentinit ${manifest} and is no longer generated.`,
    fix: `npx @agentinit/cli@${running} init`,
  });
}

function drifted(change: DriftChange, kind: DoctorIssueKind, detail: string): DoctorIssue {
  const blockId = change.blockId;
  const message =
    blockId === undefined ? `${change.path} ${detail}.` : `${change.path} managed block "${blockId}" ${detail}.`;
  return issue(kind, { path: location(change), message, fix: INIT_FIX });
}

/**
 * Content differs from what this CLI would write, and the manifest was written
 * by another CLI version. Warning so an unpinned CI upgrade does not fail the build.
 * While versions differ, a project change that alters generated text looks the
 * same as a rule-text change (PRD §6.5 trade-off).
 */
function rulesUpdate(change: DriftChange, cliVersions: DoctorCliVersions): DoctorIssue {
  const subject = change.blockId === undefined ? change.path : `${change.path} managed block "${change.blockId}"`;
  const running = cliVersions.running;
  const manifest = cliVersions.manifest;
  const runningValid = valid(running) !== null;
  const manifestValid = valid(manifest) !== null;
  if (runningValid && manifestValid && lt(running, manifest)) {
    return issue('rules-update', {
      path: location(change),
      message: `${subject} was generated by a newer agentinit (${manifest}).`,
      fix: `Run doctor with \`@agentinit/cli@${manifest}\` or newer.`,
    });
  }
  return issue('rules-update', {
    path: location(change),
    message: `${subject} was generated by agentinit ${manifest}. agentinit ${running} generates different rules.`,
    fix: `npx @agentinit/cli@${running} init`,
  });
}

/** True when versions differ, or either side is not valid semver. */
export function cliVersionsDiffer(versions: DoctorCliVersions): boolean {
  if (valid(versions.running) === null || valid(versions.manifest) === null) return true;
  return !eq(versions.running, versions.manifest);
}

function location(change: DriftChange): string {
  return change.blockId === undefined ? change.path : `${change.path}#${change.blockId}`;
}

function packageIssue(
  fragment: CheckedFragment,
  packageName: string,
  installed: Readonly<Record<string, string | null>>,
): DoctorIssue | undefined {
  if (!Object.hasOwn(installed, packageName)) return packageRemoved(fragment, packageName);
  return versionIssue(fragment, packageName, installed);
}

function versionIssue(
  fragment: CheckedFragment,
  packageName: string,
  installed: Readonly<Record<string, string | null>>,
): DoctorIssue | undefined {
  if (!Object.hasOwn(installed, packageName)) return undefined;
  const version = installed[packageName];
  if (version === null || version === undefined) return undefined;
  const range = fragment.appliesTo[packageName];
  if (range === undefined) return undefined;
  if (satisfies(version, range, { includePrerelease: true })) return undefined;
  return issue('unsupported-version', {
    message: `${fragment.name} (${fragment.id}) is selected, but ${packageName}@${version} is outside ${range}.`,
    fix: INIT_FIX,
  });
}

function packageRemoved(fragment: CheckedFragment, packageName: string): DoctorIssue {
  return issue('package-removed', {
    message: `${fragment.name} (${fragment.id}) is selected, but ${packageName} is not in the project.`,
    fix: INIT_FIX,
  });
}

function formatGroup(group: { title: string; issues: readonly DoctorIssue[] }): string {
  const lines = [group.title];
  for (const next of group.issues) {
    // The not-initialized message is the group title. Print that phrase once.
    const repeated = next.message === group.title;
    if (!repeated) lines.push(`  ${next.message}`);
    lines.push(`${repeated ? '  ' : '    '}Fix: ${next.fix}`);
  }
  return lines.join('\n');
}

function tokenCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}
