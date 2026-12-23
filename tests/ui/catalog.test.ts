import { describe, expect, it } from 'vitest';
import { loadRegistry, type Registry } from '../../src/registry/load.js';
import {
  architectureOptions,
  frameworkOptions,
  languageOptions,
  libraryOptions,
  mayOfferLibraries,
  OTHER_PROJECT_LABEL,
  OTHER_PROJECT,
} from '../../src/ui/catalog.js';
import { registryOf, ruleFragment } from './stub-registry.js';

let registry: Registry | undefined;

async function bundledRegistry(): Promise<Registry> {
  registry ??= await loadRegistry();
  return registry;
}

describe('frameworkOptions', () => {
  it('groups bundled frameworks by the PRD types and appends Other', async () => {
    const options = frameworkOptions(await bundledRegistry(), true);
    expect(options.map((option) => [option.group, option.value, option.label])).toEqual([
      ['Web frontend', 'react-vite', 'React + Vite'],
      ['Web frontend', 'react-vite-18', 'React 18 + Vite'],
      ['Full-stack web', 'nextjs-app-router', 'Next.js App Router 16'],
      ['Full-stack web', 'nextjs-app-router-15', 'Next.js App Router 15'],
      ['Full-stack web', 'nextjs-pages-router', 'Next.js Pages Router'],
      ['Backend / API', 'express', 'Express 5'],
      ['Backend / API', 'express-4', 'Express 4'],
      ['Backend / API', 'fastify', 'Fastify'],
      ['Other', OTHER_PROJECT, OTHER_PROJECT_LABEL],
    ]);
  });

  it('strips terminal controls from names and prefers hint over description', () => {
    const fragment = ruleFragment('hono', 'framework');
    const registry = registryOf([
      {
        ...fragment,
        meta: {
          ...fragment.meta,
          name: 'Hono\u001b[31m',
          description: 'a long description that would wrap past the rail',
          hint: 'fast\u001b[0m',
        },
      },
    ]);
    expect(frameworkOptions(registry, false)).toEqual([
      { value: 'hono', label: 'Hono', hint: 'fast', group: 'Other' },
    ]);
  });

  it('truncates a missing hint from the description at a word boundary', () => {
    const fragment = ruleFragment('hono', 'framework');
    const registry = registryOf([
      {
        ...fragment,
        meta: {
          ...fragment.meta,
          description: 'React 19 actions and use, public Vite env vars, and lazy-loaded components.',
        },
      },
    ]);
    expect(frameworkOptions(registry, false)[0]?.hint).toBe(
      'React 19 actions and use, public Vite env…',
    ); // 42 chars; cut before "vars,"
    expect(frameworkOptions(registry, false)[0]?.hint?.length).toBeLessThanOrEqual(48);
  });

  it('puts a framework id that has no group under Other, before the sentinel', () => {
    const options = frameworkOptions(
      registryOf([ruleFragment('react-vite', 'framework'), ruleFragment('hono', 'framework')]),
      true,
    );
    expect(options.map((option) => [option.group, option.value])).toEqual([
      ['Web frontend', 'react-vite'],
      ['Other', 'hono'],
      ['Other', OTHER_PROJECT],
    ]);
  });
});

describe('libraryOptions', () => {
  it('keeps a library only when it is agnostic or lists a selected framework', () => {
    const bundled = registryOf([
      ruleFragment('zustand', 'library', 'compatibleWith:\n  - react-vite\n'),
      ruleFragment('vitest', 'library'),
    ]);
    expect(libraryOptions(bundled, []).map((option) => option.value)).toEqual(['vitest']);
    expect(libraryOptions(bundled, ['express']).map((option) => option.value)).toEqual(['vitest']);
    expect(libraryOptions(bundled, ['react-vite']).map((option) => option.value)).toEqual([
      'zustand',
      'vitest',
    ]);
  });

  it('filters the bundled registry the same way', async () => {
    const bundled = await bundledRegistry();
    expect(libraryOptions(bundled, []).map((option) => option.value)).toEqual([
      'vitest',
      'jest',
      'playwright',
    ]);
    expect(libraryOptions(bundled, ['react-vite']).map((option) => option.value)).toEqual([
      'zustand',
      'tanstack-query',
      'tailwind',
      'shadcn',
      'react-hook-form-zod',
      'vitest',
      'jest',
      'playwright',
    ]);
  });
});

describe('mayOfferLibraries', () => {
  it('is true when an agnostic library exists, even with only the Other sentinel', () => {
    const registry = registryOf([ruleFragment('vitest', 'library')]);
    expect(mayOfferLibraries(registry, [{ value: OTHER_PROJECT }])).toBe(true);
  });

  it('ignores the Other sentinel and counts only real framework ids', () => {
    const registry = registryOf([
      ruleFragment('zustand', 'library', 'compatibleWith:\n  - react-vite\n'),
    ]);
    expect(
      mayOfferLibraries(registry, [
        { value: 'react-vite' },
        { value: OTHER_PROJECT },
      ]),
    ).toBe(true);
    expect(mayOfferLibraries(registry, [{ value: OTHER_PROJECT }])).toBe(false);
  });
});

describe('language and architecture options', () => {
  it('marks strict TypeScript and feature-based as recommended', async () => {
    const bundled = await bundledRegistry();
    const languages = languageOptions(bundled);
    const architectures = architectureOptions(bundled);
    expect(languages.map((option) => option.value)).toEqual([
      'typescript-strict',
      'typescript',
      'javascript',
      'javascript-jsdoc',
    ]);
    expect(languages[0]?.hint).toMatch(/^recommended · /);
    expect(languages.every((option) => (option.hint?.length ?? 0) <= 48)).toBe(true);
    expect(architectures.map((option) => option.value)).toEqual([
      'feature-based',
      'layered',
      'atomic-design',
      'flat',
      'modular',
    ]);
    expect(architectures[0]?.hint).toBe('recommended · src/features/<domain>');
    expect(architectures[0]?.label).toBe('Feature-Based');
    expect(architectures.every((option) => (option.hint?.length ?? 0) <= 48)).toBe(true);
  });

  it('offers JavaScript language fragments from the closed allowlist', async () => {
    const bundled = await bundledRegistry();
    const languageIds = bundled.byCategory('language').map((fragment) => fragment.meta.id);
    expect(languageIds).toEqual(
      expect.arrayContaining(['javascript', 'javascript-jsdoc', 'typescript', 'typescript-strict']),
    );
    expect(languageOptions(bundled).map((option) => option.value)).toEqual([
      'typescript-strict',
      'typescript',
      'javascript',
      'javascript-jsdoc',
    ]);
  });
});
