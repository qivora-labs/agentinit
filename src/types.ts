export type AgentTarget = 'cursor' | 'claude' | 'windsurf' | 'copilot' | 'antigravity';

export type Language = 'typescript-strict' | 'typescript' | 'javascript' | 'javascript-jsdoc';

/** From `package.json` `"type"`. `null` when absent or unrecognized (T69 may refine). */
export type ModuleSystem = 'esm' | 'cjs';

export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';

export type FragmentCategory = 'architecture' | 'language' | 'framework' | 'library' | 'workflow';

/** How a rule is activated; see the mapping in PRD §5.3. */
export type FragmentScope = 'always' | 'glob' | 'auto' | 'manual';

/** Dominant import style among cross-folder imports (T86). */
export type ImportStyle = 'alias' | 'relative';

/** Where most test files live (T86). Mixed or unknown is omitted. */
export type TestLocation = 'colocated' | 'separate';

/** Lint or format tool found by config file and/or package.json (T86). */
export type LintFormatToolId = 'eslint' | 'biome' | 'prettier' | 'oxlint';

export interface LintFormatTool {
  readonly id: LintFormatToolId;
  /** POSIX path relative to the project root (config file or `package.json`). */
  readonly configPath: string;
}

/**
 * Project conventions from static analysis (T86). Every field is optional so
 * an unknown fact renders nothing. Re-detected every run; not stored in the
 * manifest (doctor regenerates and reports drift as `outdated`).
 */
export interface ProjectConventions {
  /** Alias patterns from `compilerOptions.paths`, sorted by pattern. */
  readonly pathAliases?: readonly string[];
  readonly testLocation?: TestLocation;
  readonly lintFormatTools?: readonly LintFormatTool[];
  readonly importStyle?: ImportStyle;
}

export interface ProjectProfile {
  root: string;
  mode: 'existing' | 'greenfield';
  /** `package.json` `name`, or null when absent / greenfield. */
  name: string | null;
  /** Null in greenfield mode. */
  packageManager: PackageManager | null;
  srcDir: '' | 'src';
  language: Language;
  /**
   * From `compilerOptions.allowJs` when a tsconfig/jsconfig is present.
   * Re-detected every run; not stored in the manifest.
   */
  allowJs: boolean;
  /**
   * From `compilerOptions.checkJs` when a tsconfig/jsconfig is present.
   * Re-detected every run; not stored in the manifest.
   */
  checkJs: boolean;
  /**
   * From `package.json` `"type"` (`"module"` → esm, `"commonjs"` → cjs).
   * Re-detected every run; not stored in the manifest.
   */
  moduleSystem: ModuleSystem | null;
  /** Package name → resolved version (for example `{ next: '15.3.1' }`). */
  packages: Record<string, string>;
  scripts: Record<string, string>;
  /** Fragment ids. May be empty. Next.js app and pages can coexist. */
  frameworks: string[];
  /** Fragment ids. */
  libraries: string[];
  architecture: { id: string; confidence: number };
  /** Existing folders under srcDir (depth ≤ 2), used for the descriptive ARCHITECTURE.md. */
  folders: string[];
  /**
   * Path aliases, test location, lint/format tools, and import style.
   * Re-detected every run; not stored in the manifest.
   */
  conventions: ProjectConventions;
  agents: AgentTarget[];
  existingAgentFiles: string[];
  isMonorepo: boolean;
}

export interface FileOp {
  /** POSIX path, relative to the project root. */
  path: string;
  kind: 'file' | 'managed-block';
  /** Present for managed blocks. */
  blockId?: string;
  content: string;
  target: AgentTarget | 'shared';
}
