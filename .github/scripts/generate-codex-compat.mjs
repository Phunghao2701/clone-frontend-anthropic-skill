import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pluginsRoot = path.join(root, "plugins");
const unsupported = new Map([
  ["clangd-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["csharp-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["gopls-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["jdtls-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["kotlin-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["lua-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["php-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["pyright-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["ruby-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["rust-analyzer-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["swift-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["typescript-lsp", "LSP server registration is Claude Code specific; Codex has no plugin LSP manifest field."],
  ["explanatory-output-style", "Changes Claude Code session style through a Claude-specific hook; no portable Codex skill or equivalent hook is provided."],
  ["learning-output-style", "Changes Claude Code session style through a Claude-specific hook; no portable Codex skill or equivalent hook is provided."],
  ["theme-examples", "Registers Claude desktop theme modules; Codex has no compatible theme module runtime."],
  ["security-guidance", "This plugin is implemented as Claude lifecycle hooks and has no reusable skills, commands, agents, or MCP server to package for Codex."],
]);

function readFrontmatter(source) {
  const lines = source.split(/\r?\n/);
  if (lines[0] !== "---") return { metadata: {}, body: source };
  const end = lines.indexOf("---", 1);
  if (end < 0) return { metadata: {}, body: source };
  const header = lines.slice(1, end).join("\n");
  const metadata = {};
  for (const line of header.split(/\r?\n/)) {
    const match = line.match(/^([\w-]+):\s*(.*)$/);
    if (!match) continue;
    const [, key, raw] = match;
    if (raw === "|" || raw === ">" || raw === "") continue;
    metadata[key] = raw.replace(/^(["'])(.*)\1$/, "$2").trim();
  }
  return { metadata, body: lines.slice(end + 1).join("\n") };
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64).replace(/-+$/g, "");
}

function convertFiles(pluginRoot, kind, outputRoot) {
  const inputDir = path.join(pluginRoot, kind);
  if (!fs.existsSync(inputDir)) return 0;
  const outputKind = kind === "commands" ? "commands" : "agents";
  const files = fs.readdirSync(inputDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();
  for (const filename of files) {
    const source = fs.readFileSync(path.join(inputDir, filename), "utf8");
    const { metadata, body } = readFrontmatter(source);
    const fileStem = path.basename(filename, ".md");
    const skillName = slug(`codex-${kind === "commands" ? "command" : "agent"}-${metadata.name || fileStem}`);
    const description = (metadata.description || `${kind === "commands" ? "Workflow" : "Specialist procedure"} adapted from ${filename}.`)
      .replace(/^['"]|['"]$/g, "")
      .slice(0, 1024);
    const normalizedBody = body
      .replaceAll("${CLAUDE_PLUGIN_ROOT}", "${PLUGIN_ROOT}")
      .replaceAll("WebFetch", "web research tools")
      .replaceAll("using the Skill tool", "by loading the relevant skill")
      .replace(/[ \t]+$/gm, "")
      .replace(/\n+$/, "");
    const content = `---\nname: ${skillName}\ndescription: ${JSON.stringify(description)}\n---\n\n> Codex adaptation of the Claude Code ${kind === "commands" ? "command" : "agent"} in \`${kind}/${filename}\`. Claude-only tools, hooks, and invocation syntax may need a Codex equivalent.\n\n${normalizedBody}`;
    const outputDir = path.join(outputRoot, outputKind, skillName);
    fs.mkdirSync(outputDir, { recursive: true });
    fs.writeFileSync(path.join(outputDir, "SKILL.md"), content, "utf8");
  }
  return files.length;
}

const entries = [];
const reports = [];
for (const dirent of fs.readdirSync(pluginsRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
  const name = dirent.name;
  const pluginRoot = path.join(pluginsRoot, name);
  const claudeManifestPath = path.join(pluginRoot, ".claude-plugin", "plugin.json");
  if (!fs.existsSync(claudeManifestPath)) continue;
  const claudeManifest = JSON.parse(fs.readFileSync(claudeManifestPath, "utf8"));
  if (unsupported.has(name)) {
    reports.push({ name, status: "excluded", reason: unsupported.get(name) });
    continue;
  }

  const codexRoot = path.join(pluginRoot, "codex");
  const skillCount = fs.existsSync(path.join(pluginRoot, "skills"))
    ? walk(path.join(pluginRoot, "skills")).filter((item) => path.basename(item) === "SKILL.md").length
    : 0;
  const commandCount = convertFiles(pluginRoot, "commands", path.join(codexRoot, "skills"));
  const agentCount = convertFiles(pluginRoot, "agents", path.join(codexRoot, "skills"));
  const mcpSource = path.join(pluginRoot, ".mcp.json");
  let mcpEnabled = false;
  if (fs.existsSync(mcpSource) && name !== "example-plugin") {
    const originalMcp = JSON.parse(fs.readFileSync(mcpSource, "utf8"));
    const servers = structuredClone(originalMcp.mcpServers || {});
    for (const server of Object.values(servers)) {
      if (server.type === "http") server.type = "streamable-http";
      if (typeof server.url === "string") server.url = server.url.replace("${FUSION_MCP_PORT:-27182}", "27182");
    }
    const codexMcpPath = path.join(codexRoot, "mcp.json");
    fs.mkdirSync(codexRoot, { recursive: true });
    fs.writeFileSync(codexMcpPath, `${JSON.stringify({ $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json", mcpServers: servers }, null, 2)}\n`, "utf8");
    mcpEnabled = true;
  }

  if (skillCount + commandCount + agentCount === 0 && !mcpEnabled) {
    reports.push({ name, status: "excluded", reason: "No Codex-portable skills, commands, agents, or MCP server found." });
    continue;
  }

  const displayName = claudeManifest.displayName || name.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
  const codexManifest = {
    name,
    version: claudeManifest.version || "0.1.0",
    description: claudeManifest.description || `${displayName} workflows for Codex.`,
    interface: {
      displayName,
      shortDescription: (claudeManifest.description || `${displayName} workflows for Codex.`).slice(0, 100),
      category: "Developer Tools",
    },
  };
  const skillPaths = [];
  if (skillCount) skillPaths.push("./skills");
  if (commandCount) skillPaths.push("./codex/skills/commands");
  if (agentCount) skillPaths.push("./codex/skills/agents");
  if (skillPaths.length) codexManifest.skills = skillPaths;
  if (mcpEnabled) codexManifest.mcpServers = "./codex/mcp.json";
  const codexManifestPath = path.join(pluginRoot, ".codex-plugin", "plugin.json");
  fs.mkdirSync(path.dirname(codexManifestPath), { recursive: true });
  fs.writeFileSync(codexManifestPath, `${JSON.stringify(codexManifest, null, 2)}\n`, "utf8");

  entries.push({
    name,
    source: { source: "local", path: `./plugins/${name}` },
    policy: { installation: "AVAILABLE", authentication: "ON_USE" },
    category: "Developer Tools",
  });
  reports.push({ name, status: "supported", skills: skillCount, convertedCommands: commandCount, convertedAgents: agentCount, mcp: mcpEnabled });
}

function walk(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walk(fullPath));
    else if (entry.isFile()) result.push(fullPath);
  }
  return result;
}

const marketplacePath = path.join(root, ".agents", "plugins", "marketplace.json");
fs.mkdirSync(path.dirname(marketplacePath), { recursive: true });
fs.writeFileSync(marketplacePath, `${JSON.stringify({
  name: "anthropic-claude-plugins-codex",
  interface: { displayName: "Anthropic Claude Plugins for Codex" },
  plugins: entries,
}, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(root, "CODEX_SUPPORT.md"), `# Codex compatibility\n\nThis repository remains the official Claude plugins repository. The repo-scoped Codex marketplace at \`.agents/plugins/marketplace.json\` exposes the first-party plugins that can be packaged for Codex. It is a local/repo marketplace; it does not publish these plugins to OpenAI's public directory.\n\n## Install and use\n\nOpen this repository in the ChatGPT desktop app with Codex, then choose the repository marketplace in the Plugins Directory. You can also add the checked-out repository as a marketplace using \`codex plugin marketplace add .\` and install a listed plugin from the desktop Plugins Directory. Restart the app after changing marketplace files.\n\nThe Codex manifests preserve existing skills and package Claude Code commands and agents as separate Codex skills under each plugin's \`codex/skills/\` directory. Invoke a converted workflow by its skill name or ask Codex to use it. A converted skill is an instruction adaptation, not a Claude subagent or slash-command runtime. Review its references to Claude-only tools, settings, user configuration, or interaction behavior before relying on it.\n\n## Codex compatibility limits\n\n- Codex skills and MCP servers are supported package components. \`claude-for-manufacturing\` has a converted MCP configuration; its Fusion server must be running at \`http://127.0.0.1:27182/mcp\` in Codex's execution environment.\n- Claude lifecycle hooks are not bundled here. Codex hooks require Codex event/input/output semantics, user trust, and locally available scripts; Claude-only module hooks, prompt matching, and user-config interpolation do not transfer automatically.\n- Claude \`userConfig\`, agents, slash commands, LSP server registrations, and desktop themes do not have direct one-to-one plugin equivalents. Command and agent instructions are exposed as skills where practical; they do not retain Claude's dispatch semantics.\n- Plugins without a portable capability are omitted from the Codex marketplace: ${[...unsupported.entries()].map(([plugin, reason]) => `\n  - \`${plugin}\`: ${reason}`).join("")}\n- \`external_plugins/\` and the Claude marketplace remain unchanged.\n\n## Regenerate compatibility files\n\nRun \`node .github/scripts/generate-codex-compat.mjs\` from the repository root after changing first-party plugin manifests, skills, commands, or agents.\n`, "utf8");

const supportDocPath = path.join(root, "CODEX_SUPPORT.md");
const supportDoc = fs.readFileSync(supportDocPath, "utf8");
fs.writeFileSync(supportDocPath, supportDoc.replace(/[ \t]+$/gm, ""), "utf8");

console.log(JSON.stringify({ supported: entries.length, excluded: reports.filter((item) => item.status === "excluded").length, reports }, null, 2));
