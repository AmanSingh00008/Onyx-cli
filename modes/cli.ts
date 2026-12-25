import { select, isCancel } from '@clack/prompts';
import { runMenuChoice } from './menu-choice.ts';

export async function runcliMode(): Promise<void> {
  // Load a mode only after selection. A broken or missing optional provider
  // dependency must not prevent the user from opening the rest of the menu.
  const handlers = {
    agent: async () => { const { runAgentMode } = await import('./agent/orchestrator.ts'); await runAgentMode(); },
    plan: async () => { const { runPlanMode } = await import('./plan/orchestrator.ts'); await runPlanMode(); },
    ask: async () => { const { runAskMode } = await import('./ask/orchestrator.ts'); await runAskMode(); },
  };

  while (true) {
    const mode = await select({
      message: 'Choose a mode',
      options: [
        { value: 'agent', label: 'Agent Mode' },
        { value: 'plan', label: 'Plan Mode' },
        { value: 'ask', label: 'Ask Mode' },
        { value: 'back', label: 'Back to main menu' },
      ],
    });
    if (isCancel(mode) || mode === 'back') return;
    await runMenuChoice(mode, handlers, console.error);
  }
}
