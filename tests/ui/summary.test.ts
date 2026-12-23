import { describe, expect, it } from 'vitest';
import { CANCELLED } from '../../src/exit-codes.js';
import { AgentInitError } from '../../src/errors.js';
import { loadRegistry, type Registry } from '../../src/registry/load.js';
import type { ProjectDraft } from '../../src/detect/index.js';
import {
  NO_FRAMEWORK_NOTICE,
  NO_FRAMEWORK_SUMMARY,
  formatSummary,
  formatSummaryTitle,
} from '../../src/ui/format.js';
import { changeExistingSetup, confirmDetected } from '../../src/ui/summary.js';
import type { FakeAnswer } from '../../src/ui/prompter.js';
import { createTheme } from '../../src/ui/theme.js';
import { choicePrompt, recordingPrompter, type RecordedCall } from './recording-prompter.js';
import { sampleDraft } from './draft.js';

let registry: Registry | undefined;
const theme = createTheme(false, true);

async function bundledRegistry(): Promise<Registry> {
  registry ??= await loadRegistry();
  return registry;
}

function choiceCalls(
  calls: readonly RecordedCall[],
  method: 'select' | 'multiselect' | 'groupMultiselect',
): RecordedCall[] {
  return calls.filter((call) => call.method === method);
}

describe('confirmDetected', () => {
  it('returns the draft unchanged when the user accepts it', async () => {
    const draft = sampleDraft();
    const bundled = await bundledRegistry();
    const { prompter, calls } = recordingPrompter([
      { type: 'select', value: 'use' },
      { type: 'multiselect', value: ['cursor', 'windsurf'] },
    ]);

    const result = await confirmDetected(prompter, draft, bundled, { theme });

    expect(result.selection).toEqual({
      language: draft.language,
      architecture: draft.architecture.id,
      frameworks: [...draft.frameworks],
      libraries: [...draft.libraries],
      origin: {
        'typescript-strict': 'detected',
        'feature-based': 'detected',
        'nextjs-app-router': 'detected',
        vitest: 'detected',
      },
    });
    expect(result.agents).toEqual(['cursor', 'windsurf']);
    expect(calls[0]).toMatchObject({
      method: 'note',
      title: formatSummaryTitle(draft.name),
      message: formatSummary({ draft, registry: bundled, notices: [], warnings: [], theme }),
    });
    expect(choiceCalls(calls, 'select')).toHaveLength(1);
  });

  it('applies customize answers', async () => {
    const draft = sampleDraft();
    const { prompter, calls } = recordingPrompter([
      { type: 'select', value: 'customize' },
      { type: 'select', value: 'typescript' },
      { type: 'groupMultiselect', value: ['express'] },
      { type: 'groupMultiselect', value: ['playwright'] },
      { type: 'select', value: 'flat' },
      { type: 'select', value: true },
      { type: 'multiselect', value: ['claude'] },
    ]);

    const result = await confirmDetected(prompter, draft, await bundledRegistry(), { theme });
    const frameworks = calls.find(
      (call) =>
        call.method === 'groupMultiselect' && choicePrompt(call).message.includes('frameworks'),
    );
    const libraries = calls.find(
      (call) =>
        call.method === 'groupMultiselect' && choicePrompt(call).message.includes('libraries'),
    );
    const language = choiceCalls(calls, 'select').find((call) =>
      choicePrompt(call).message.includes('language'),
    );
    const agents = choiceCalls(calls, 'multiselect')[0];

    expect(result.selection).toEqual({
      language: 'typescript',
      architecture: 'flat',
      frameworks: ['express'],
      libraries: ['playwright'],
      origin: {
        typescript: 'manual',
        flat: 'manual',
        express: 'manual',
        playwright: 'manual',
      },
    });
    expect(result.agents).toEqual(['claude']);
    expect(result.workflows).toBe(true);
    expect(result.excluded).toEqual(['nextjs-app-router', 'vitest']);
    expect(choicePrompt(language).message).toBe('1/6 Which language should we use?');
    expect(choicePrompt(frameworks).required).toBe(false);
    expect(choicePrompt(libraries).required).toBe(false);
    expect(choicePrompt(libraries).options.map((option) => option.value)).toEqual([
      'vitest',
      'jest',
      'playwright',
    ]);
    expect(choicePrompt(agents).message).toBe(
      '6/6 Which agents should we generate rules for?\nAGENTS.md is always written.',
    );
  });

  it('removes a fragment from excluded when Customize selects it again', async () => {
    const draft = sampleDraft({ libraries: ['vitest', 'zustand'] });
    const { prompter } = recordingPrompter([
      { type: 'select', value: 'customize' },
      { type: 'select', value: 'typescript-strict' },
      { type: 'groupMultiselect', value: ['nextjs-app-router'] },
      { type: 'groupMultiselect', value: ['vitest', 'zustand'] },
      { type: 'select', value: 'feature-based' },
      { type: 'select', value: true },
      { type: 'multiselect', value: ['cursor'] },
    ]);

    const result = await confirmDetected(prompter, draft, await bundledRegistry(), {
      theme,
      excluded: ['zustand'],
      detectedIds: ['nextjs-app-router', 'vitest', 'zustand'],
    });
    expect(result.excluded).toEqual([]);
  });

  it('keeps excluded when the user accepts the configuration', async () => {
    const draft = sampleDraft({ libraries: ['vitest'] });
    const { prompter } = recordingPrompter([
      { type: 'select', value: 'use' },
      { type: 'multiselect', value: ['cursor'] },
    ]);

    const result = await confirmDetected(prompter, draft, await bundledRegistry(), {
      theme,
      excluded: ['zustand'],
      detectedIds: ['nextjs-app-router', 'vitest', 'zustand'],
    });
    expect(result.excluded).toEqual(['zustand']);
  });

  it('asks for architecture when confidence is low even if the user accepts the rest', async () => {
    const draft = sampleDraft({ architecture: { id: 'feature-based', confidence: 0.5 } });
    const { prompter, calls } = recordingPrompter([
      { type: 'select', value: 'use' },
      { type: 'select', value: 'layered' },
      { type: 'multiselect', value: ['cursor'] },
    ]);

    const result = await confirmDetected(prompter, draft, await bundledRegistry(), { theme });
    const architecture = choiceCalls(calls, 'select')[1];

    expect(result.selection.architecture).toBe('layered');
    expect(result.selection.language).toBe(draft.language);
    expect(result.selection.frameworks).toEqual(draft.frameworks);
    expect(result.selection.libraries).toEqual(draft.libraries);
    expect(result.selection.origin.layered).toBe('manual');
    expect(result.selection.origin['feature-based']).toBeUndefined();
    expect(choicePrompt(architecture).initialValue).toBe('flat');
    expect(choicePrompt(architecture).message).toBe(
      'Not sure about the architecture (0.5). Which one should we use?',
    );
  });

  it('shows none detected for a project without a framework', async () => {
    const draft = sampleDraft({
      frameworks: [],
      libraries: ['vitest'],
      packages: { typescript: '5.9.2' },
    });
    const bundled = await bundledRegistry();
    const { prompter, calls } = recordingPrompter([
      { type: 'select', value: 'use' },
      { type: 'multiselect', value: ['cursor'] },
    ]);

    await confirmDetected(prompter, draft, bundled, { theme });
    const note = calls[0];
    if (note?.method !== 'note') throw new Error('expected a summary note');
    expect(note.message).toContain(NO_FRAMEWORK_SUMMARY);
    expect(note.message).toContain(NO_FRAMEWORK_NOTICE);
    expect(note.message).toBe(formatSummary({
      draft,
      registry: bundled,
      notices: [],
      warnings: [],
      theme,
    }));
  });

  it('does not add a second architecture prompt when customizing a low-confidence project', async () => {
    const draft = sampleDraft({ architecture: { id: 'feature-based', confidence: 0.25 } });
    const { prompter, calls } = recordingPrompter([
      { type: 'select', value: 'customize' },
      { type: 'select', value: 'typescript-strict' },
      { type: 'groupMultiselect', value: ['nextjs-app-router'] },
      { type: 'groupMultiselect', value: ['vitest'] },
      { type: 'select', value: 'flat' },
      { type: 'select', value: true },
      { type: 'multiselect', value: ['cursor'] },
    ]);

    const result = await confirmDetected(prompter, draft, await bundledRegistry(), { theme });
    const architecture = choiceCalls(calls, 'select').find((call) =>
      choicePrompt(call).message.includes('architecture'),
    );

    expect(result.selection.architecture).toBe('flat');
    expect(choiceCalls(calls, 'select')).toHaveLength(4);
    expect(choicePrompt(architecture).message).toBe('4/6 Which architecture should we follow?');
    expect(choicePrompt(architecture).initialValue).toBe('flat');
  });

  it('appends detection notices to a re-run summary', async () => {
    const draft = sampleDraft();
    const bundled = await bundledRegistry();
    const { prompter, calls } = recordingPrompter([{ type: 'select', value: 'use' }]);

    await confirmDetected(prompter, draft, bundled, {
      theme,
      summary: 'No package changes since the last run.',
      title: 'What changed',
      agents: ['cursor'],
      notices: [
        { kind: 'unsupported-version', package: 'tailwindcss', version: '3.4.0', fragmentId: 'tailwind' },
      ],
      warnings: [{ kind: 'legacy-agent-file', path: '.cursorrules' }],
    });

    const note = calls[0];
    expect(note).toMatchObject({ method: 'note', title: 'What changed' });
    if (note?.method !== 'note') throw new Error('expected a summary note');
    expect(note.message).toContain('No package changes since the last run.');
    expect(note.message).toContain('tailwindcss@3.4.0 detected — no matching rules yet.');
    expect(note.message).toContain('.cursorrules still loads alongside the new rules and will not be modified.');
    expect(note.message).not.toContain('Package manager:');
  });

  it('preselects detected agents and lets --agents skip the prompt', async () => {
    const draft = sampleDraft({ suggestedAgents: ['claude'] });
    const detected = recordingPrompter([
      { type: 'select', value: 'use' },
      { type: 'multiselect', value: ['claude'] },
    ]);
    await confirmDetected(detected.prompter, draft, await bundledRegistry(), { theme });
    expect(choicePrompt(choiceCalls(detected.calls, 'multiselect')[0]).initialValues).toEqual(['claude']);

    const overridden = recordingPrompter([{ type: 'select', value: 'use' }]);
    const result = await confirmDetected(overridden.prompter, draft, await bundledRegistry(), {
      theme,
      agents: ['copilot'],
    });
    expect(result.agents).toEqual(['copilot']);
    expect(result.copilotInline).toBe(false);
    expect(choiceCalls(overridden.calls, 'multiselect')).toHaveLength(0);
  });

  it('asks about Copilot inline mode after Customize when Copilot is selected', async () => {
    const draft = sampleDraft();
    const { prompter, calls } = recordingPrompter([
      { type: 'select', value: 'customize' },
      { type: 'select', value: 'typescript-strict' },
      { type: 'groupMultiselect', value: ['nextjs-app-router'] },
      { type: 'groupMultiselect', value: ['vitest'] },
      { type: 'select', value: 'feature-based' },
      { type: 'select', value: true },
      { type: 'multiselect', value: ['copilot'] },
      { type: 'select', value: true },
    ]);

    const result = await confirmDetected(prompter, draft, await bundledRegistry(), {
      theme,
      copilotInline: false,
    });
    expect(result.agents).toEqual(['copilot']);
    expect(result.copilotInline).toBe(true);
    const inlinePrompt = choiceCalls(calls, 'select').find((call) =>
      choicePrompt(call).message.includes('copilot-instructions.md'),
    );
    expect(inlinePrompt).toBeDefined();
  });

  it.each([
    { name: 'configuration', answers: [{ type: 'cancel' }] },
    {
      name: 'low-confidence architecture',
      draft: sampleDraft({ architecture: { id: 'feature-based', confidence: 0.5 } }),
      answers: [{ type: 'select', value: 'use' }, { type: 'cancel' }],
    },
    {
      name: 'agents',
      answers: [{ type: 'select', value: 'use' }, { type: 'cancel' }],
    },
  ] satisfies { name: string; answers: FakeAnswer[]; draft?: ProjectDraft }[])(
    'cancel at the $name prompt exits 130',
    async ({ answers, draft }) => {
      const { prompter } = recordingPrompter(answers);
      const pending = confirmDetected(prompter, draft ?? sampleDraft(), await bundledRegistry(), { theme });
      await expect(pending).rejects.toBeInstanceOf(AgentInitError);
      await expect(pending).rejects.toMatchObject({ exitCode: CANCELLED });
    },
  );
});

describe('changeExistingSetup', () => {
  it('preselects the current answers and skips the use-or-customize card', async () => {
    const draft = sampleDraft({ libraries: ['vitest', 'zustand'] });
    const { prompter, calls } = recordingPrompter([
      { type: 'select', value: 'typescript' },
      { type: 'groupMultiselect', value: ['nextjs-app-router'] },
      { type: 'groupMultiselect', value: ['vitest'] },
      { type: 'select', value: 'layered' },
      { type: 'select', value: false },
      { type: 'multiselect', value: ['claude'] },
    ]);

    const result = await changeExistingSetup(prompter, draft, await bundledRegistry(), {
      selection: {
        language: 'typescript-strict',
        architecture: 'feature-based',
        frameworks: ['nextjs-app-router'],
        libraries: ['vitest', 'zustand'],
        origin: {},
      },
      agents: ['cursor'],
      workflows: true,
    });

    expect(calls.some((call) => call.method === 'note')).toBe(false);
    expect(choicePrompt(choiceCalls(calls, 'select')[0]).initialValue).toBe('typescript-strict');
    expect(choicePrompt(choiceCalls(calls, 'groupMultiselect')[1]).initialValues).toEqual([
      'vitest',
      'zustand',
    ]);
    expect(choicePrompt(choiceCalls(calls, 'multiselect')[0]).initialValues).toEqual(['cursor']);
    expect(result.selection.libraries).toEqual(['vitest']);
    expect(result.agents).toEqual(['claude']);
    expect(result.workflows).toBe(false);
  });
});
