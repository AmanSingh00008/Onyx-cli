import { multiselect, isCancel } from '@clack/prompts';
import chalk from 'chalk';
import type { Plan, PlanStep } from './types.ts';
import { renderTerminalMarkdown } from '../../tui/terminal-md.ts';
import { describeStep, planStepLabel } from './step-description.ts';
import { resolvePlanSelection } from './resolve-selection.ts';


const COMPLEXITY_COLOR: Record<NonNullable<PlanStep['complexity']>, string> = {
  low: chalk.green('low'),
  medium: chalk.yellow('medium'),
  high: chalk.red('high'),
};


export function printPlan(plan: Plan): void {
  if (plan.researchSummary?.trim()) {
    console.log(chalk.bold('\n🔍 Research summary'));
    console.log(renderTerminalMarkdown(plan.researchSummary));
  }
  console.log(chalk.bold('\n📋 Generated Plan\n'));
  for (const [i, s] of plan.steps.entries()) {
    const tag = s.complexity ? `[${COMPLEXITY_COLOR[s.complexity]}]` : '';
    console.log(`  ${chalk.cyan(`Step ${String(i + 1).padStart(2)}`)}. ${chalk.bold(planStepLabel(s))} ${tag}`);
    for (const line of describeStep(s)) console.log(`           ${line}`);
  }
  console.log();
}


export async function selectSteps(plan: Plan): Promise<PlanStep[]> {
  const options = plan.steps.map((s) => ({
    value: s.id,
    label: planStepLabel(s),
    hint: s.complexity ?? '',
  }));

  const picked = await multiselect<string>({
    message: 'Select steps to execute (space toggles, enter confirms)',
    options,
    initialValues: plan.steps.map((s) => s.id),
    required: false,
  });

  if (isCancel(picked)) return [];
  return resolvePlanSelection(plan.steps, picked);
}
