#!/usr/bin/env bun

import { Command } from "commander";
import { diagnosticSummary } from "./doctor.ts";

const program = new Command();

program
  .name("Onyx-cli")
  .description(
    "A sleek CLI for rapid fullstack scaffolding and workflow automation.",
  )
  .version("1.0.0");

program
  .command("wakeup")
  .description("Wake up the Onyx CLI")
  .action(async () => {
    const { runwakeup } = await import("./tui/wakeup.ts");
    await runwakeup();
  });

program.command("doctor")
  .description("Check runtime and configuration without making provider requests")
  .action(() => {
    console.log(diagnosticSummary({
      bunVersion: process.versions.bun,
      stdinTTY: process.stdin.isTTY,
      stdoutTTY: process.stdout.isTTY,
      env: process.env,
    }).join("\n"));
  });

await program.parseAsync(process.argv);
