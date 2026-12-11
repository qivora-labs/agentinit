import { describe, expect, it } from 'vitest';
import type { DoctorIssue } from '../../src/doctor/checks.js';
import {
  annotationFilePath,
  escapeGithubData,
  escapeGithubProperty,
  formatGithubAnnotations,
} from '../../src/doctor/github-format.js';

describe('escapeGithubData', () => {
  it.each([
    ['leaves plain text', 'hello', 'hello'],
    ['escapes percent first', '50% done', '50%25 done'],
    ['double-escapes already-encoded percent', '50%25 done', '50%2525 done'],
    ['escapes CR and LF', 'a\rb\nc', 'a%0Db%0Ac'],
    ['leaves comma and colon for the message body', 'a,b: c', 'a,b: c'],
  ] as const)('%s', (_name, input, expected) => {
    expect(escapeGithubData(input)).toBe(expected);
  });
});

describe('escapeGithubProperty', () => {
  it('escapes percent, CR, LF, colon, and comma', () => {
    expect(escapeGithubProperty('a,b:c%d\r\ne')).toBe('a%2Cb%3Ac%25d%0D%0Ae');
  });
});

describe('annotationFilePath', () => {
  it.each([
    ['undefined path', undefined, undefined],
    ['plain path', 'AGENTS.md', 'AGENTS.md'],
    ['strips block id', 'AGENTS.md#core', 'AGENTS.md'],
    ['nested path with block', '.cursor/rules/x.mdc#unused', '.cursor/rules/x.mdc'],
  ] as const)('%s', (_name, input, expected) => {
    expect(annotationFilePath(input)).toBe(expected);
  });
});

describe('formatGithubAnnotations', () => {
  it('returns empty string when there are no issues', () => {
    expect(formatGithubAnnotations([])).toBe('');
  });

  it('prints error and warning commands with title and message+fix', () => {
    const issues = [
      issue({
        kind: 'missing',
        severity: 'error',
        path: 'AGENTS.md#core',
        message: 'Managed block missing',
        fix: 'npx @agentinit/cli init',
      }),
      issue({
        kind: 'legacy-file',
        severity: 'warning',
        path: '.cursorrules',
        message: '.cursorrules still loads alongside the new rules.',
        fix: 'Remove .cursorrules if you no longer need it.',
      }),
    ] as const satisfies readonly DoctorIssue[];

    expect(formatGithubAnnotations(issues)).toBe(
      [
        '::error file=AGENTS.md,title=agentinit missing::Managed block missing%0AFix: npx @agentinit/cli init',
        '::warning file=.cursorrules,title=agentinit legacy-file::.cursorrules still loads alongside the new rules.%0AFix: Remove .cursorrules if you no longer need it.',
        '',
      ].join('\n'),
    );
  });

  it('omits file= when the issue has no path', () => {
    const issues = [
      issue({
        kind: 'not-initialized',
        severity: 'error',
        message: 'Not initialized',
        fix: 'npx @agentinit/cli init',
      }),
    ];
    expect(formatGithubAnnotations(issues)).toBe(
      '::error title=agentinit not-initialized::Not initialized%0AFix: npx @agentinit/cli init\n',
    );
  });

  it('escapes reserved characters in file, title, and message', () => {
    const issues = [
      issue({
        kind: 'edited',
        severity: 'error',
        path: 'path:with,chars#block',
        message: '50% broken\nline',
        fix: 'fix: a,b',
      }),
    ];
    expect(formatGithubAnnotations(issues)).toBe(
      '::error file=path%3Awith%2Cchars,title=agentinit edited::50%25 broken%0Aline%0AFix: fix: a,b\n',
    );
  });
});

function issue(partial: {
  readonly kind: DoctorIssue['kind'];
  readonly severity: DoctorIssue['severity'];
  readonly path?: string;
  readonly message: string;
  readonly fix: string;
}): DoctorIssue {
  return {
    kind: partial.kind,
    severity: partial.severity,
    message: partial.message,
    fix: partial.fix,
    ...(partial.path === undefined ? {} : { path: partial.path }),
  };
}
