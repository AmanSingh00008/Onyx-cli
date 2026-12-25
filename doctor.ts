export function interactiveTerminal(stdinTTY?: boolean, stdoutTTY?: boolean): boolean {
  return stdinTTY === true && stdoutTTY === true;
}

export function diagnosticSummary(input: {
  bunVersion?: string;
  stdinTTY?: boolean;
  stdoutTTY?: boolean;
  env: Record<string, string | undefined>;
}): string[] {
  return [
    `Runtime: ${input.bunVersion ? `Bun ${input.bunVersion}` : 'Not running in Bun'}`,
    `Interactive terminal: ${interactiveTerminal(input.stdinTTY, input.stdoutTTY) ? 'yes' : 'no'}`,
    `Standard input: ${input.stdinTTY ? 'terminal' : 'redirected or unavailable'}`,
    `Standard output: ${input.stdoutTTY ? 'terminal' : 'redirected or unavailable'}`,
    `OPENROUTER_API_KEY: ${input.env.OPENROUTER_API_KEY?.trim() ? 'configured' : 'not configured'}`,
    `FIRECRAWL_API_KEY: ${input.env.FIRECRAWL_API_KEY?.trim() ? 'configured' : 'not configured (optional)'}`,
  ];
}
