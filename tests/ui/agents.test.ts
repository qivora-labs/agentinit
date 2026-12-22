import { describe, expect, it } from 'vitest';
import { AGENT_TARGETS, DEFAULT_AGENTS } from '../../src/context.js';
import { CANCELLED } from '../../src/exit-codes.js';
import { AgentInitError } from '../../src/errors.js';
import { AGENT_HINTS, resolvedAgents, selectAgents } from '../../src/ui/agents.js';
import { choicePrompt, recordingPrompter } from './recording-prompter.js';

describe('resolvedAgents', () => {
  it('uses every agent but Antigravity when nothing is preselected', () => {
    expect(resolvedAgents([])).toEqual(['cursor', 'claude', 'windsurf', 'copilot']);
  });

  it('keeps Antigravity when its config already exists', () => {
    expect(resolvedAgents(['antigravity'])).toEqual(['antigravity']);
  });

  it('keeps agents whose config already exists', () => {
    expect(resolvedAgents(['claude', 'windsurf'])).toEqual(['claude', 'windsurf']);
  });

  it('lets --agents replace preselection, including an empty list', () => {
    expect(resolvedAgents(['claude'], ['copilot'])).toEqual(['copilot']);
    expect(resolvedAgents(['claude'], [])).toEqual([]);
  });
});

describe('selectAgents', () => {
  it('offers all five, preselects the default four, and shows folder hints plus the AGENTS.md note', async () => {
    const { prompter, calls } = recordingPrompter([
      { type: 'multiselect', value: [...AGENT_TARGETS] },
    ]);
    const selected = await selectAgents(prompter, { preselected: [] });
    const prompt = choicePrompt(calls[0]);
    expect(selected).toEqual([...AGENT_TARGETS]);
    expect(prompt.required).toBe(false);
    expect(prompt.initialValues).toEqual([...DEFAULT_AGENTS]);
    expect(prompt.message).toBe(
      'Which agents should we generate rules for?\nAGENTS.md is always written.',
    );
    expect(prompt.options.map((option) => option.label)).toEqual([
      'Cursor',
      'Claude Code',
      'Windsurf',
      'GitHub Copilot',
      'Antigravity',
    ]);
    expect(prompt.options.map((option) => option.hint)).toEqual([
      AGENT_HINTS.cursor,
      AGENT_HINTS.claude,
      AGENT_HINTS.windsurf,
      AGENT_HINTS.copilot,
      AGENT_HINTS.antigravity,
    ]);
  });

  it('prefixes a step count when provided', async () => {
    const { prompter, calls } = recordingPrompter([
      { type: 'multiselect', value: [...AGENT_TARGETS] },
    ]);
    await selectAgents(prompter, { preselected: [] }, { step: 5, total: 5 });
    expect(choicePrompt(calls[0]).message).toBe(
      '5/5 Which agents should we generate rules for?\nAGENTS.md is always written.',
    );
  });

  it('preselects only the detected agents', async () => {
    const { prompter, calls } = recordingPrompter([{ type: 'multiselect', value: ['windsurf'] }]);
    await selectAgents(prompter, { preselected: ['windsurf'] });
    expect(choicePrompt(calls[0]).initialValues).toEqual(['windsurf']);
  });

  it('skips the prompt when --agents is set', async () => {
    const { prompter, calls } = recordingPrompter([]);
    await expect(selectAgents(prompter, { preselected: ['cursor'], override: ['copilot'] })).resolves.toEqual([
      'copilot',
    ]);
    expect(calls).toEqual([]);
  });

  it('cancel exits 130', async () => {
    const { prompter } = recordingPrompter([{ type: 'cancel' }]);
    const pending = selectAgents(prompter, { preselected: [] });
    await expect(pending).rejects.toBeInstanceOf(AgentInitError);
    await expect(pending).rejects.toMatchObject({ exitCode: CANCELLED });
  });
});
