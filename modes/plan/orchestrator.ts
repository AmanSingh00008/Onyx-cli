import chalk from "chalk";
import { confirm, isCancel, text } from "@clack/prompts";
import { ToolLoopAgent, stepCountIs } from "ai";
import { getAgentModel } from "../../ai/ai.config.ts";
import { ActionTracker } from "../agent/action-tracker.ts";
import { ToolExecutor } from "../agent/tool-executor.ts";
import { createAgentTools } from "../agent/agent-tools.ts";
import { defaultAgentConfig } from "../agent/types.ts";
import { runApprovalFlow } from "../agent/approval.ts";
import { renderTerminalMarkdown } from "../../tui/terminal-md.ts";
import { generatePlan } from "./planner.ts";
import { printPlan, selectSteps } from "./selection.ts";
import { stepPrompt } from "./step-prompt.ts";
import { planStepLabel } from "./step-description.ts";
import { runSelectedSteps } from "./run-selected-steps.ts";
import { confirmedExecution } from "./confirmation.ts";
import { createWebTools } from "./web-tools.ts";




export async function runPlanMode(): Promise<void> {
  console.log(chalk.bold("\n🧭 Plan Mode\n"));

  const goal = await text({ message: "What is your goal?" });
  if (isCancel(goal) || !goal.trim()) return;

  const plan = await generatePlan(goal.trim());

  printPlan(plan);

  const selected = await selectSteps(plan);
  if (selected.length === 0) return;

  const proceed = await confirm({
    message: `Execute ${selected.length} step(s)`,
    initialValue: true,
  });
  if (!confirmedExecution(proceed)) return;

  const config = defaultAgentConfig();
  const tracker = new ActionTracker();
  const executor = new ToolExecutor(tracker, config);


  const tools = {
    ...createAgentTools(executor),
    ...createWebTools(tracker)
  };

  try {
    await runSelectedSteps(selected, async (step) => {
      console.log(chalk.bold(`\n🔧 ${planStepLabel(step)}\n`));

      const agent = new ToolLoopAgent({
        model:getAgentModel(),
        stopWhen:stepCountIs(30),
        tools
      });

      return agent.generate({prompt:stepPrompt(plan.goal , step)});
    }, (output) => console.log(renderTerminalMarkdown(output)));

    const ok = await runApprovalFlow(tracker);

    if (!ok) return;

    const { errors } = executor.applyApprovedFromTracker();
    if (errors.length) {
      console.log(chalk.red('\nSome operations reported errors:\n'));
      for (const e of errors) console.log(chalk.red(`  • ${e}`));
    } else {
      console.log(chalk.green('\n✓ Applied.\n'));
    }
  } finally {
    executor.clearStaging();
  }
}
