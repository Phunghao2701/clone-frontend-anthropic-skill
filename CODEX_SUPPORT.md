# Codex compatibility

This repository remains the official Claude plugins repository. The repo-scoped Codex marketplace at `.agents/plugins/marketplace.json` exposes the first-party plugins that can be packaged for Codex. It is a local/repo marketplace; it does not publish these plugins to OpenAI's public directory.

## Install and use

Open this repository in the ChatGPT desktop app with Codex, then choose the repository marketplace in the Plugins Directory. You can also add the checked-out repository as a marketplace using `codex plugin marketplace add .` and install a listed plugin from the desktop Plugins Directory. Restart the app after changing marketplace files.

The Codex manifests preserve existing skills and package Claude Code commands and agents as separate Codex skills under each plugin's `codex/skills/` directory. Invoke a converted workflow by its skill name or ask Codex to use it. A converted skill is an instruction adaptation, not a Claude subagent or slash-command runtime. Review its references to Claude-only tools, settings, user configuration, or interaction behavior before relying on it.

## Codex compatibility limits

- Codex skills and MCP servers are supported package components. `claude-for-manufacturing` has a converted MCP configuration; its Fusion server must be running at `http://127.0.0.1:27182/mcp` in Codex's execution environment.
- Claude lifecycle hooks are not bundled here. Codex hooks require Codex event/input/output semantics, user trust, and locally available scripts; Claude-only module hooks, prompt matching, and user-config interpolation do not transfer automatically.
- Claude `userConfig`, agents, slash commands, LSP server registrations, and desktop themes do not have direct one-to-one plugin equivalents. Command and agent instructions are exposed as skills where practical; they do not retain Claude's dispatch semantics.
- Plugins without a portable capability are omitted from the Codex marketplace:
  - `clangd-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `csharp-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `gopls-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `jdtls-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `kotlin-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `lua-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `php-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `pyright-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `ruby-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `rust-analyzer-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `swift-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `typescript-lsp`: LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field.
  - `explanatory-output-style`: Changes Claude Code session style through a Claude-specific hook; no portable Codex skill or equivalent hook is provided.
  - `learning-output-style`: Changes Claude Code session style through a Claude-specific hook; no portable Codex skill or equivalent hook is provided.
  - `theme-examples`: Registers Claude desktop theme modules; Codex has no compatible theme module runtime.
  - `security-guidance`: This plugin is implemented as Claude lifecycle hooks and has no reusable skills, commands, agents, or MCP server to package for Codex.
- `external_plugins/` and the Claude marketplace remain unchanged.

## Regenerate compatibility files

Run `node .github/scripts/generate-codex-compat.mjs` from the repository root after changing first-party plugin manifests, skills, commands, or agents.
