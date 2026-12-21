import { cac, type CAC, type Command } from 'cac';
import { stat } from 'node:fs/promises';
import * as path from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { add } from './commands/add.js';
import { doctor, parseDoctorFormat } from './commands/doctor.js';
import type { DoctorFormat } from './doctor/github-format.js';
import { init } from './commands/init.js';
import { list, type ListOptions } from './commands/list.js';
import { remove } from './commands/remove.js';
import { update } from './commands/update.js';
import type { Prompter } from './ui/prompter.js';
import { AGENT_TARGETS, createRunContext, parseAgents, type RunContext } from './context.js';
import { AgentInitError } from './errors.js';
import { ERROR, SUCCESS } from './exit-codes.js';
import { createLogger, type Logger, type LoggerChrome } from './ui/logger.js';
import { colorEnabled, supportsUnicode } from './ui/theme.js';
// Inlined by tsdown. Reading package.json from disk would miss the packed binary.
import pkg from '../package.json' with { type: 'json' };

export interface CommandIo {
  stdout: Writable;
  stderr: Writable;
  stdin: Readable;
}

const BUG_REPORT_LINE = 'This is a bug — please report it';

const defaultIo: CommandIo = {
  stdout: process.stdout,
  stderr: process.stderr,
  stdin: process.stdin,
};

export interface RunOptions {
  /** Interactive tests inject a scripted prompter. The default is Clack. */
  readonly prompter?: Prompter;
  /** Backup timestamps. Tests pass a fixed clock. */
  readonly now?: Date;
  /** Backup folder hex suffix. Tests pass a fixed value with `now`. */
  readonly backupSuffix?: string;
  /** When true before rename, `init` deletes temp files and writes nothing. */
  readonly shouldStop?: () => boolean;
  /** True while temp files exist and the process must not exit yet. */
  readonly onAtomicWrite?: (active: boolean) => void;
  /** Tests load a fixture registry instead of the packaged one. */
  readonly registryDir?: string;
}

export async function run(argv: string[], io: CommandIo = defaultIo, options: RunOptions = {}): Promise<number> {
  let json = false;
  let framed = false;
  try {
    const cli = createCli();
    const parsed = cli.parse(toCacArgv(argv), { run: false });
    json = parsed.options.json === true;
    const chrome = terminalChrome();

    if (parsed.options.help === true) {
      const logger = createLogger(io, false, chrome);
      logger.open();
      framed = logger.presented;
      printHelp(cli, io.stdout);
      return SUCCESS;
    }
    if (parsed.options.version === true && cli.matchedCommand === undefined) {
      io.stdout.write(`${pkg.version}\n`);
      return SUCCESS;
    }
    if (cli.matchedCommand === undefined && cli.args[0] !== undefined) {
      throw new AgentInitError(`Unknown command "${cli.args[0]}".`);
    }

    assertKnownOptions(cli.matchedCommand ?? cli.globalCommand);
    const ctx = await buildContext(parsed.options, io, argv);
    json = ctx.json;
    const commandName = cli.matchedCommand?.name ?? 'init';
    const logger = createLogger(io, ctx.json, chrome);
    logger.open(commandName);
    framed = logger.presented;
    const doctorFormat =
      commandName === 'doctor' ? readDoctorFormatFlag(parsed.options.format) : undefined;
    if (commandName === 'doctor' && ctx.json && doctorFormat === 'github') {
      throw new AgentInitError('Cannot combine --format github with --json.');
    }
    return await dispatch(commandName, ctx, logger, {
      stdout: io.stdout,
      category: commandName === 'list' ? readCategoryFlag(parsed.options.category) : undefined,
      doctorFormat,
      doctorStrict: commandName === 'doctor' && parsed.options.strict === true,
      removeAll: commandName === 'remove' && parsed.options.all === true,
      removeIds: commandName === 'remove' ? positionalArgs(cli.args) : [],
      addIds: commandName === 'add' ? positionalArgs(cli.args) : [],
      prompter: options.prompter,
      now: options.now,
      backupSuffix: options.backupSuffix,
      shouldStop: options.shouldStop,
      onAtomicWrite: options.onAtomicWrite,
      registryDir: options.registryDir,
    });
  } catch (error) {
    return reportError(error, io, json, framed);
  }
}

function createCli(): CAC {
  const cli = cac('agentinit');
  cli.usage('[command] [options]');
  cli.option('-y, --yes', 'Never prompt; use non-interactive defaults');
  cli.option('--dry-run', 'Print the planned file tree and diffs without writing');
  cli.option('--agents <list>', `Comma-separated agents: ${AGENT_TARGETS.join(', ')}`);
  cli.option('--cwd <path>', 'Run against another directory');
  cli.option('--force', 'Replace unmanaged and edited files after backing them up');
  cli.option('--json', 'Machine-readable output for init, list, doctor, remove, update, add, and dry-run');
  cli.option('--no-workflows', 'Skip slash-command workflow files on init');
  cli.option(
    '--copilot-inline',
    'Copy always-on rules into .github/copilot-instructions.md',
  );
  cli.option(
    '--no-copilot-inline',
    'Keep a pointer to AGENTS.md in .github/copilot-instructions.md',
  );
  cli.command('init', 'Bootstrap agent rules for this project');
  cli
    .command('list', 'Browse available fragments')
    .option('--category <name>', 'Only show fragments in one category');
  cli
    .command('doctor', 'Check that generated rules match the project')
    .option('--format <name>', 'Output format: text or github (default: text)')
    .option('--strict', 'Treat warnings as errors (exit 2)');
  cli
    // cac's `[...ids]` / `<...ids>` form is required for true variadics; `[ids...]`
    // only binds the first arg and leaves the rest as "Unused args".
    .command('remove [...ids]', 'Remove fragments or every owned file')
    .option('--all', 'Remove every owned file, managed block, and the manifest');
  cli.command('update', 'Re-sync rules and list fragment version changes');
  cli.command('add <...ids>', 'Add fragments to the saved selection and regenerate');
  // cac sets default:true for negated flags and prints "(default: true)", which
  // reads as if workflows are skipped, or Copilot inline mode is on, by default.
  // Strip that from help only; parsing is unchanged.
  cli.help(omitNegatedFlagDefaults);
  cli.version(pkg.version);
  // Help and version are printed by run() so tests can capture the streams.
  cli.showHelpOnExit = false;
  cli.showVersionOnExit = false;
  return cli;
}

function toCacArgv(argv: readonly string[]): string[] {
  // cac drops argv[0] and argv[1] (the node binary and the script).
  if (isProcessArgv(argv)) return [...argv];
  return ['node', 'agentinit', ...argv];
}

function isProcessArgv(argv: readonly string[]): boolean {
  const executable = argv[0];
  if (executable === undefined || executable.startsWith('-')) return false;
  const base = path.basename(executable).toLowerCase();
  return base === 'node' || base === 'node.exe';
}

function assertKnownOptions(command: Command): void {
  try {
    command.checkUnknownOptions();
    command.checkOptionValue();
    command.checkRequiredArgs();
    command.checkUnusedArgs();
  } catch (error) {
    if (error instanceof Error && error.name === 'CACError') {
      throw new AgentInitError(error.message);
    }
    throw error;
  }
}

async function buildContext(
  options: CAC['options'],
  io: CommandIo,
  argv: readonly string[],
): Promise<RunContext> {
  return createRunContext({
    cwd: await resolveCwd(options.cwd),
    yes: options.yes === true,
    dryRun: options.dryRun === true,
    agents: readAgents(options.agents),
    force: options.force === true,
    json: options.json === true,
    // cac maps `--no-workflows` to `workflows: false`.
    noWorkflows: options.workflows === false,
    // Tri-state: inspect argv so an absent flag keeps the saved manifest value.
    copilotInline: readCopilotInlineFlag(argv),
    stdinIsTTY: isTerminal(io.stdin),
    stdoutIsTTY: isTerminal(io.stdout),
  });
}

/** Last occurrence of `--copilot-inline` / `--no-copilot-inline` wins; else unset. */
function readCopilotInlineFlag(argv: readonly string[]): boolean | undefined {
  let value: boolean | undefined;
  for (const arg of argv) {
    if (arg === '--copilot-inline') value = true;
    else if (arg === '--no-copilot-inline') value = false;
  }
  return value;
}

async function resolveCwd(value: unknown): Promise<string> {
  if (value === undefined) return path.resolve(process.cwd());
  if (typeof value !== 'string' || value.length === 0) {
    throw new AgentInitError('Flag --cwd requires a directory path.');
  }
  const resolved = path.resolve(value);
  try {
    const info = await stat(resolved);
    if (!info.isDirectory()) {
      throw new AgentInitError(notADirectory(resolved));
    }
    return resolved;
  } catch (error) {
    if (error instanceof AgentInitError) throw error;
    const code = nodeErrorCode(error);
    // A user path can fail stat for reasons other than a missing leaf
    // (ENOTDIR, EACCES, ELOOP). Those are input errors, not defects.
    if (code !== undefined) throw new AgentInitError(await cwdStatMessage(code, resolved));
    throw error;
  }
}

async function cwdStatMessage(code: string, resolved: string): Promise<string> {
  // Windows reports ENOENT when an ancestor is a file. POSIX reports ENOTDIR
  // for that path, so walk parents and use the same message on both.
  if (code === 'ENOENT' && (await ancestorIsFile(resolved))) return notADirectory(resolved);
  if (code === 'ENOENT') return `Directory not found: ${resolved}`;
  if (code === 'ENOTDIR') return notADirectory(resolved);
  return `Cannot access directory: ${resolved}`;
}

function notADirectory(resolved: string): string {
  return `Not a directory: ${resolved}`;
}

async function ancestorIsFile(resolved: string): Promise<boolean> {
  let parent = path.dirname(resolved);
  while (parent !== resolved) {
    try {
      const info = await stat(parent);
      return !info.isDirectory();
    } catch (error) {
      const code = nodeErrorCode(error);
      if (code === 'ENOTDIR') return true;
      if (code !== 'ENOENT') return false;
    }
    resolved = parent;
    parent = path.dirname(parent);
  }
  return false;
}

function readAgents(value: unknown): RunContext['agents'] {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new AgentInitError(
      `Flag --agents requires a comma-separated list. Valid values: ${AGENT_TARGETS.join(', ')}.`,
    );
  }
  return parseAgents(value);
}

async function dispatch(
  name: string,
  ctx: RunContext,
  logger: Logger,
  io: {
    stdout: CommandIo['stdout'];
    category: string | undefined;
    doctorFormat: DoctorFormat | undefined;
    doctorStrict: boolean;
    removeAll: boolean;
    removeIds: readonly string[];
    addIds: readonly string[];
    prompter: Prompter | undefined;
    now: Date | undefined;
    backupSuffix: string | undefined;
    shouldStop: (() => boolean) | undefined;
    onAtomicWrite: ((active: boolean) => void) | undefined;
    registryDir: string | undefined;
  },
): Promise<number> {
  const writeOpts = {
    stdout: io.stdout,
    ...(io.prompter === undefined ? {} : { prompter: io.prompter }),
    ...(io.now === undefined ? {} : { now: io.now }),
    ...(io.backupSuffix === undefined ? {} : { backupSuffix: io.backupSuffix }),
    ...(io.shouldStop === undefined ? {} : { shouldStop: io.shouldStop }),
    ...(io.onAtomicWrite === undefined ? {} : { onAtomicWrite: io.onAtomicWrite }),
  };
  const registryOpts =
    io.registryDir === undefined ? {} : { registryDir: io.registryDir };
  switch (name) {
    case 'init':
      return await init(ctx, logger, { ...writeOpts, ...registryOpts });
    case 'list':
      return await list(ctx, logger, {
        ...listOptions(io),
        ...registryOpts,
        ...(io.now === undefined ? {} : { now: io.now }),
      });
    case 'doctor':
      return await doctor(ctx, logger, {
        stdout: io.stdout,
        ...registryOpts,
        ...(io.now === undefined ? {} : { now: io.now }),
        ...(io.doctorFormat === undefined ? {} : { format: io.doctorFormat }),
        ...(io.doctorStrict ? { strict: true } : {}),
      });
    case 'remove':
      return await remove(ctx, logger, {
        ...writeOpts,
        ...registryOpts,
        all: io.removeAll,
        ids: io.removeIds,
      });
    case 'update':
      return await update(ctx, logger, { ...writeOpts, ...registryOpts });
    case 'add':
      return await add(ctx, logger, { ...writeOpts, ...registryOpts, ids: io.addIds });
    default:
      throw new AgentInitError(`Unknown command "${name}".`);
  }
}

function positionalArgs(args: readonly unknown[]): string[] {
  return args.filter((arg): arg is string => typeof arg === 'string' && arg.length > 0);
}

function listOptions(io: { stdout: CommandIo['stdout']; category: string | undefined }): ListOptions {
  const options: ListOptions = { stdout: io.stdout };
  if (io.category !== undefined) options.category = io.category;
  return options;
}

function readCategoryFlag(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new AgentInitError('Flag --category requires a category name.');
  }
  return value;
}

function readDoctorFormatFlag(value: unknown): DoctorFormat | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new AgentInitError('Flag --format requires a format name.');
  }
  return parseDoctorFormat(value);
}

function printHelp(cli: CAC, stdout: Writable): void {
  const original = console.info;
  console.info = (...args: unknown[]) => {
    stdout.write(`${args.map((arg) => (typeof arg === 'string' ? arg : String(arg))).join(' ')}\n`);
  };
  try {
    cli.outputHelp();
  } finally {
    console.info = original;
  }
}

/**
 * cac prints `(default: true)` on every `--no-*` option, which reads as if the
 * negation were on by default (`--no-workflows`, `--no-copilot-inline`). Drop it.
 */
function omitNegatedFlagDefaults(
  sections: readonly { readonly title?: string; readonly body: string }[],
): { title?: string; body: string }[] {
  return sections.map((section) => {
    if (section.title !== 'Options') return { ...section };
    return {
      ...section,
      body: section.body
        .split('\n')
        .map((line) =>
          /^\s*--no-/u.test(line) ? line.replace(/\s*\(default: true\)\s*$/u, '') : line,
        )
        .join('\n'),
    };
  });
}

function terminalChrome(): LoggerChrome {
  return {
    unicode: supportsUnicode(process.env, process.platform),
    color: colorEnabled(process.env),
    columns: stdoutColumns(),
  };
}

/** `stdout.columns` is missing when the stream is not a TTY. */
function stdoutColumns(): number {
  const value: unknown = process.stdout.columns;
  return typeof value === 'number' && value > 0 ? value : 80;
}

function reportError(error: unknown, io: CommandIo, json: boolean, framed: boolean): number {
  const logger = createLogger(io, json, terminalChrome());
  if (error instanceof AgentInitError) {
    writeError(logger, framed, error.message);
    if (error.hint !== undefined) logger.error(error.hint);
    return error.exitCode;
  }

  const message = error instanceof Error ? error.message : 'Unexpected failure';
  writeError(logger, framed, message);
  logger.error(BUG_REPORT_LINE);
  if (process.env.DEBUG === 'agentinit' && error instanceof Error && error.stack !== undefined) {
    io.stderr.write(`${error.stack}\n`);
  }
  return ERROR;
}

function writeError(logger: Logger, framed: boolean, message: string): void {
  if (framed) {
    logger.close(message, { stream: 'stderr', tone: 'error' });
    return;
  }
  logger.error(message);
}

function nodeErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

function isTerminal(stream: object): boolean {
  return 'isTTY' in stream && stream.isTTY === true;
}
