import type { DoctorIssue } from './checks.js';

export const DOCTOR_FORMATS = ['text', 'github'] as const;

export type DoctorFormat = (typeof DOCTOR_FORMATS)[number];

/**
 * GitHub Actions workflow-command annotations for doctor issues.
 * Escaping matches `@actions/core` (`escapeData` / `escapeProperty`); command
 * shape is documented at:
 * https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/workflow-commands-for-github-actions
 */
export function formatGithubAnnotations(issues: readonly DoctorIssue[]): string {
  if (issues.length === 0) return '';
  return `${issues.map(formatGithubAnnotation).join('\n')}\n`;
}

export function escapeGithubData(value: string): string {
  return value.replace(/%/gu, '%25').replace(/\r/gu, '%0D').replace(/\n/gu, '%0A');
}

export function escapeGithubProperty(value: string): string {
  return escapeGithubData(value).replace(/:/gu, '%3A').replace(/,/gu, '%2C');
}

/** Strip `#blockId` so annotations point at the file GitHub can open. */
export function annotationFilePath(path: string | undefined): string | undefined {
  if (path === undefined) return undefined;
  const hash = path.indexOf('#');
  return hash === -1 ? path : path.slice(0, hash);
}

function formatGithubAnnotation(issue: DoctorIssue): string {
  const level = issue.severity === 'error' ? 'error' : 'warning';
  const title = escapeGithubProperty(`agentinit ${issue.kind}`);
  const file = annotationFilePath(issue.path);
  const properties =
    file === undefined
      ? `title=${title}`
      : `file=${escapeGithubProperty(file)},title=${title}`;
  const message = escapeGithubData(`${issue.message}\nFix: ${issue.fix}`);
  return `::${level} ${properties}::${message}`;
}
