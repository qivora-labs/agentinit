import { describe, expect, it } from 'vitest';
import { renderTargetContext } from '../../src/plan/render.js';
import { agentsMdAdapter } from '../../src/targets/agents-md.js';
import { layeredFragment, profile, resolved, ruleFragment } from '../plan/helpers.js';

describe('agentsMdAdapter', () => {
  it('keeps a fragment name from opening a link or another heading', () => {
    const ctx = renderTargetContext(
      profile({ scripts: {} }),
      resolved([
        layeredFragment(),
        ruleFragment({
          id: 'hostile',
          name: 'Click](http://evil.test)\u2028## Injected',
          category: 'language',
          scope: 'always',
          order: 20,
          body: 'RULE',
        }),
      ]),
    );
    const op = agentsMdAdapter(ctx)[0];
    if (op === undefined) throw new Error('missing agents op');

    expect(op.content).toContain('- [Click\\](http://evil.test) ## Injected](#clickhttpeviltest--injected)');
    expect(op.content).toContain('## Click\\](http://evil.test) ## Injected');
    expect(op.content).toContain('RULE');
    expect(op.content).not.toContain('](http://evil.test)](#');
    expect(op.content).not.toContain('\n## Injected');
  });

  it('omits the block H1 when the existing file already has one', () => {
    const base = renderTargetContext(profile({ scripts: {} }), resolved([layeredFragment()]));
    const withH1 = agentsMdAdapter(base)[0];
    const withoutH1 = agentsMdAdapter({ ...base, omitBlockH1: new Set(['AGENTS.md']) })[0];
    if (withH1 === undefined || withoutH1 === undefined) throw new Error('missing agents op');

    expect(withH1.content.startsWith('# AGENTS.md\n')).toBe(true);
    expect(withoutH1.content.startsWith('# AGENTS.md\n')).toBe(false);
    expect(withoutH1.content.startsWith('Always-on rules')).toBe(true);
    expect(withoutH1.content).toContain('## Contents');
    expect(withoutH1.content).toBe(withH1.content.replace(/^# AGENTS\.md\n\n/u, ''));
  });

  it('omits Project conventions when the profile has no convention facts', () => {
    const ctx = renderTargetContext(profile({ scripts: {} }), resolved([layeredFragment()]));
    const op = agentsMdAdapter(ctx)[0];
    if (op === undefined) throw new Error('missing agents op');
    expect(op.content).not.toContain('## Project conventions');
    expect(op.content).not.toContain('project-conventions');
  });

  it('places Project conventions after Project commands and in the table of contents', () => {
    const ctx = renderTargetContext(
      profile({
        conventions: {
          pathAliases: ['@/*'],
          importStyle: 'alias',
          testLocation: 'colocated',
          lintFormatTools: [
            { id: 'eslint', configPath: 'eslint.config.js' },
            { id: 'prettier', configPath: '.prettierrc' },
          ],
        },
      }),
      resolved([layeredFragment()]),
    );
    const op = agentsMdAdapter(ctx)[0];
    if (op === undefined) throw new Error('missing agents op');
    const content = op.content;

    expect(content).toContain('- [Project conventions](#project-conventions)');
    const commands = content.indexOf('## Project commands');
    const conventions = content.indexOf('## Project conventions');
    const architecture = content.indexOf('## Architecture');
    expect(commands).toBeGreaterThan(-1);
    expect(conventions).toBeGreaterThan(commands);
    expect(architecture).toBeGreaterThan(conventions);
    expect(content).toContain(
      '- **PREFER** the `@/*` alias over relative imports across folders.',
    );
    expect(content).toContain(
      '- **ALWAYS** put tests next to the file they test (`*.test.ts`).',
    );
    expect(content).toContain(
      '- **ALWAYS** run `pnpm lint` (ESLint) and format with Prettier before finishing.',
    );
  });
});
