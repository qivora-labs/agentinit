import { describe, expect, it } from 'vitest';
import {
  PROJECT_CONVENTIONS_TOKEN_BUDGET,
  renderProjectConventions,
  type ConventionsRenderContext,
} from '../../src/plan/conventions.js';
import { estimateTokens } from '../../src/plan/tokens.js';
import type { ProjectConventions } from '../../src/types.js';

const ctx: ConventionsRenderContext = {
  packageManager: 'pnpm',
  scripts: { lint: 'eslint .' },
  ext: 'ts',
};

describe('renderProjectConventions', () => {
  it('returns undefined when no facts are present', () => {
    expect(renderProjectConventions({}, ctx)).toBeUndefined();
  });

  it('renders a path-aliases fact without an import-style preference', () => {
    expect(renderProjectConventions({ pathAliases: ['@/*'] }, ctx)).toBe(
      '- **PREFER** the `@/*` alias for cross-folder imports when it fits.',
    );
  });

  it('renders an alias-dominant import style with the preferred alias', () => {
    expect(
      renderProjectConventions({ pathAliases: ['@/*'], importStyle: 'alias' }, ctx),
    ).toBe('- **PREFER** the `@/*` alias over relative imports across folders.');
  });

  it('renders a relative-dominant import style', () => {
    expect(renderProjectConventions({ importStyle: 'relative' }, ctx)).toBe(
      '- **PREFER** relative imports across folders over path aliases.',
    );
  });

  it('renders colocated tests with the language extension', () => {
    expect(renderProjectConventions({ testLocation: 'colocated' }, ctx)).toBe(
      '- **ALWAYS** put tests next to the file they test (`*.test.ts`).',
    );
    expect(
      renderProjectConventions({ testLocation: 'colocated' }, { ...ctx, ext: 'js' }),
    ).toBe('- **ALWAYS** put tests next to the file they test (`*.test.js`).');
  });

  it('renders a separate tests folder', () => {
    expect(renderProjectConventions({ testLocation: 'separate' }, ctx)).toBe(
      '- **ALWAYS** put tests in a dedicated `tests/`, `test/`, or `__tests__/` folder, not next to sources.',
    );
  });

  it('renders ESLint and Prettier with the package-manager lint command', () => {
    const conventions: ProjectConventions = {
      lintFormatTools: [
        { id: 'eslint', configPath: 'eslint.config.js' },
        { id: 'prettier', configPath: '.prettierrc' },
      ],
    };
    expect(renderProjectConventions(conventions, ctx)).toBe(
      '- **ALWAYS** run `pnpm lint` (ESLint) and format with Prettier before finishing.',
    );
    expect(
      renderProjectConventions(conventions, {
        ...ctx,
        packageManager: 'npm',
      }),
    ).toBe(
      '- **ALWAYS** run `npm run lint` (ESLint) and format with Prettier before finishing.',
    );
  });

  it('renders Biome alone with the package-manager lint command when present', () => {
    expect(
      renderProjectConventions(
        { lintFormatTools: [{ id: 'biome', configPath: 'biome.json' }] },
        ctx,
      ),
    ).toBe('- **ALWAYS** run `pnpm lint` (Biome) to lint and format before finishing.');
    expect(
      renderProjectConventions(
        { lintFormatTools: [{ id: 'biome', configPath: 'biome.json' }] },
        { ...ctx, scripts: {} },
      ),
    ).toBe('- **ALWAYS** lint and format with Biome before finishing.');
  });

  it('lists the first three path aliases and how many more remain', () => {
    expect(
      renderProjectConventions(
        {
          pathAliases: ['@/*', '@lib/*', '@utils/*', '@components/*', '@hooks/*'],
          importStyle: 'alias',
        },
        ctx,
      ),
    ).toBe(
      '- **PREFER** path aliases (`@/*`, `@lib/*`, `@utils/*`, and 2 more) over relative imports across folders.',
    );
  });

  it('escapes path aliases that would break a code span or inject a new line', () => {
    expect(renderProjectConventions({ pathAliases: ['evil`\n## Injected'] }, ctx)).toBe(
      '- **PREFER** the ``evil` ## Injected`` alias for cross-folder imports when it fits.',
    );
    expect(
      renderProjectConventions(
        { pathAliases: ['c`d', 'a|b', 'e\nf'], importStyle: 'alias' },
        ctx,
      ),
    ).toBe(
      '- **PREFER** path aliases (``c`d``, a\\|b, `e f`) over relative imports across folders.',
    );
  });

  it('stays within the soft section token budget when every fact is present', () => {
    const body = renderProjectConventions(
      {
        pathAliases: ['@/*', '@lib/*', '@utils/*', '@components/*'],
        importStyle: 'alias',
        testLocation: 'colocated',
        lintFormatTools: [
          { id: 'eslint', configPath: 'eslint.config.js' },
          { id: 'oxlint', configPath: '.oxlintrc.json' },
          { id: 'prettier', configPath: '.prettierrc' },
        ],
      },
      ctx,
    );
    expect(body).toBeDefined();
    if (body === undefined) throw new Error('expected conventions body');
    expect(estimateTokens(body)).toBeLessThanOrEqual(PROJECT_CONVENTIONS_TOKEN_BUDGET);
  });
});
