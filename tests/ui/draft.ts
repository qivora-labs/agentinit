import type { ProjectDraft } from '../../src/detect/index.js';

export function sampleDraft(overrides: Partial<ProjectDraft> = {}): ProjectDraft {
  return {
    root: '/repo/app',
    mode: 'existing',
    name: 'app',
    packageManager: 'pnpm',
    srcDir: 'src',
    language: 'typescript-strict',
    allowJs: false,
    checkJs: false,
    moduleSystem: null,
    packages: { next: '16.3.0', react: '19.0.0' },
    scripts: { dev: 'next dev' },
    frameworks: ['nextjs-app-router'],
    libraries: ['vitest'],
    architecture: { id: 'feature-based', confidence: 0.875 },
    folders: ['features'],
    conventions: {},
    existingAgentFiles: [],
    suggestedAgents: [],
    isMonorepo: false,
    ...overrides,
  };
}
