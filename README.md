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

## Project layout

- `index.ts` registers the commands.
- `tui/` contains the terminal interface.
- `modes/` contains the interactive mode implementations.
- `ai/` contains model configuration and client setup.

Some interactive features use external providers and may require configuration. The commands above do not place any credentials in the repository. Keep tokens and API keys out of commits.
