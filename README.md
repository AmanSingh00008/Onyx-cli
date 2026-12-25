# Onyx CLI

Onyx is an experimental TypeScript command-line app with an interactive terminal menu. It runs with Bun.

## Install and open the CLI

From the repository root:

```sh
bun install
bun run index.ts --help
```

Use `--help` to list the available commands. To open the interactive menu:

```sh
bun run index.ts wakeup
```

Wakeup needs an interactive input and output terminal. For scripts, redirects or pipes, use the non-interactive `doctor` or `--help` commands.

## Project layout

- `index.ts` registers the commands.
- `tui/` contains the terminal interface.
- `modes/` contains the interactive mode implementations.
- `ai/` contains model configuration and client setup.

Some interactive features use external providers and may require configuration. The commands above do not place any credentials in the repository. Keep tokens and API keys out of commits.

## Check your local setup without network requests

```sh
bun run index.ts doctor
bun run test
```

Doctor reports the runtime, whether the terminal is interactive (with separate input/output details to diagnose redirects and pipes), and whether provider variables are configured; it never displays their values or sends network requests. The test command uses Node 24's built-in test runner for dependency-free TypeScript checks. Provider calls, installation and interactive CLI flows need Bun and installed dependencies and are not covered by these offline checks.
