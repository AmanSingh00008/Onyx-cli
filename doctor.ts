export function diagnosticSummary(input: {
  bunVersion?: string;
  stdinTTY?: boolean;
  stdoutTTY?: boolean;
  env: Record<string, string | undefined>;
}): string[] {
  return [
    `Runtime: ${input.bunVersion ? `Bun ${input.bunVersion}` : 'Not running in Bun'}`,
    `Interactive terminal: ${input.stdinTTY && input.stdoutTTY ? 'yes' : 'no'}`,
    `OPENROUTER_API_KEY: ${input.env.OPENROUTER_API_KEY?.trim() ? 'configured' : 'not configured'}`,
    `FIRECRAWL_API_KEY: ${input.env.FIRECRAWL_API_KEY?.trim() ? 'configured' : 'not configured (optional)'}`,
  ];
}
