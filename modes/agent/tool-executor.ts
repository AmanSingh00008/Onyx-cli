import fs from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";
import type { AgentConfig, ActionLog } from "./types";
import { ActionTracker } from "./action-tracker";

const TEXT_EXT = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".md",
  ".mdx",
  ".css",
  ".html",
  ".yml",
  ".yaml",
  ".toml",
  ".txt",
]);

function isProbablyTextFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return TEXT_EXT.has(ext) || ext === "";
}

export class ToolExecutor {
  private overlay = new Map<string, string>();
  private deleted = new Set<string>();
  private stagedFolders = new Set<string>();
  private readonly norm = (rel: string) =>
    path.posix.normalize(rel.split(path.sep).join("/")).replace(/^\.\//, "");

  constructor(
    private readonly tracker: ActionTracker,
    private readonly config: AgentConfig,
  ) {}

  private resolveSafe(rel: string): string {
    const abs = path.resolve(this.config.codebasePath, rel);
    const root = path.resolve(this.config.codebasePath);
    const relCheck = path.relative(root, abs);
    if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) {
      throw new Error(`Path escapes workspace: ${rel}`);
    }
    return abs;
  }

  private excluded(relPath: string): boolean {
    const norm = this.norm(relPath);
    const segments = norm.split("/");
    const base = segments[segments.length - 1] ?? "";

    for (const pat of this.config.excludePatterns) {
      if (pat === "*.log" && base.endsWith(".log")) return true;
      if (pat === ".env*" && base.startsWith(".env")) return true;
      if (pat.includes("*")) continue;
      if (segments.includes(pat) || norm === pat || norm.startsWith(`${pat}/`))
        return true;
    }
    return false;
  }

  private assertNotExcluded(rel: string, op: string): void {
    if (this.excluded(rel)) {
      throw new Error(`${op}: path is excluded by policy: ${rel}`);
    }
  }

  getEffectiveText(rel: string): string | undefined {
    const key = this.norm(rel);
    if (this.deleted.has(key)) return undefined;
    if (this.overlay.has(key)) return this.overlay.get(key);
    const abs = this.resolveSafe(rel);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return undefined;
    return fs.readFileSync(abs, "utf8");
  }

  readFile(rel: string): string {
    this.assertNotExcluded(rel, "read_file");
    const abs = this.resolveSafe(rel);
    const key = this.norm(rel);
    if (this.deleted.has(key)) throw new Error(`File not found: ${rel}`);

    let text: string;
    if (this.overlay.has(key)) {
      text = this.overlay.get(key)!;
      if (Buffer.byteLength(text, "utf8") > this.config.maxFileSizeToRead) {
        throw new Error(`File too large: ${rel}`);
      }
    } else {
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
        throw new Error(`File not found: ${rel}`);
      }
      const st = fs.statSync(abs);
      if (st.size > this.config.maxFileSizeToRead) {
        throw new Error(`File too large: ${rel}`);
      }
      text = fs.readFileSync(abs, "utf8");
    }
    this.tracker.log({
      type: "code_analysis",
      path: key,
      details: { after: text, toolName: "read_file" },
      status: "executed",
    });
    return text;
  }

  createFile(rel: string, content: string): string {
    if (!this.config.tools.allowFileCreation)
      throw new Error("File creation disabled");
    this.assertNotExcluded(rel, "create_file");
    const key = this.norm(rel);
    const abs = this.resolveSafe(rel);
    if (this.overlay.has(key) || (fs.existsSync(abs) && !this.deleted.has(key))) {
      throw new Error(`create_file: already exists: ${rel}`);
    }
    this.deleted.delete(key);
    this.overlay.set(key, content);
    this.tracker.log({
      type: "file_create",
      path: key,
      details: { after: content },
      status: "pending",
    });
    return `Staged new file: ${key}`;
  }

  modifyFile(rel: string, content: string): string {
    if (!this.config.tools.allowFileModification)
      throw new Error("File modification disabled");
    this.assertNotExcluded(rel, "modify_file");
    const before = this.getEffectiveText(rel);
    if (before === undefined)
      throw new Error(`modify_file: file not found: ${rel}`);
    const key = this.norm(rel);
    this.overlay.set(key, content);
    this.tracker.log({
      type: "file_modify",
      path: key,
      details: { before, after: content },
      status: "pending",
    });
    return `Staged update: ${key}`;
  }

  deleteFile(rel: string): string {
    if (!this.config.tools.allowFileModification)
      throw new Error("File deletion disabled");
    this.assertNotExcluded(rel, "delete_file");
    const before = this.getEffectiveText(rel);
    if (before === undefined)
      throw new Error(`delete_file: file not found: ${rel}`);
    const key = this.norm(rel);
    this.overlay.delete(key);
    this.deleted.add(key);
    this.tracker.log({
      type: "file_delete",
      path: key,
      details: { before },
      status: "pending",
    });
    return `Staged delete: ${key}`;
  }

  createFolder(rel: string): string {
    if (!this.config.tools.allowFolderCreation)
      throw new Error("Folder creation disabled");
    this.assertNotExcluded(rel, "create_folder");
    const key = this.norm(path.relative(this.config.codebasePath, this.resolveSafe(rel)));
    this.stagedFolders.add(key);
    this.tracker.log({
      type: "folder_create",
      path: key,
      details: { after: key },
      status: "pending",
    });
    return `Staged folder: ${key}`;
  }

  private collectEffectiveEntries(rel: string, recursive: boolean, operation: string): { rootKey: string; lines: Set<string> } {
    this.assertNotExcluded(rel, operation);
    const abs = this.resolveSafe(rel);
    const rootKey = this.norm(path.relative(this.config.codebasePath, abs));
    const directoryPrefix = rootKey === "." ? "" : rootKey + "/";
    const onDisk = fs.existsSync(abs);
    const isDiskDirectory = onDisk && fs.statSync(abs).isDirectory();
    const stagedDirectory = this.stagedFolders.has(rootKey) ||
      [...this.overlay.keys(), ...this.stagedFolders].some(key => key.startsWith(directoryPrefix) && key !== rootKey);
    if (this.deleted.has(rootKey) || (!onDisk && !this.overlay.has(rootKey) && !stagedDirectory)) {
      throw new Error(`${operation}: not found: ${rel}`);
    }

    const lines = new Set<string>();
    if (this.overlay.has(rootKey) || (onDisk && !isDiskDirectory)) {
      lines.add(rootKey);
    } else {
      const walk = (dir: string, prefix: string) => {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, ent.name);
          const key = this.norm(path.relative(this.config.codebasePath, full));
          if (this.excluded(key) || this.deleted.has(key)) continue;
          const name = prefix + ent.name;
          if (ent.isDirectory()) {
            lines.add(name + "/");
            if (recursive) walk(full, name + "/");
          } else {
            lines.add(name);
          }
        }
      };
      if (isDiskDirectory) walk(abs, "");

      // Surface pending file and folder paths without writing to disk. Add
      // their implicit parent directories, but only to the requested depth.
      const addStaged = (key: string, isDirectory: boolean) => {
        if (key === rootKey || !key.startsWith(directoryPrefix) || this.excluded(key) ||
            this.deleted.has(key)) return;
        const parts = key.slice(directoryPrefix.length).split("/");
        for (let i = 0; i < parts.length; i++) {
          const isFolder = i < parts.length - 1 || isDirectory;
          lines.add(parts.slice(0, i + 1).join("/") + (isFolder ? "/" : ""));
          if (!recursive) break;
        }
      };
      for (const key of this.overlay.keys()) addStaged(key, false);
      for (const key of this.stagedFolders) addStaged(key, true);
    }

    return { rootKey, lines };
  }

  listFiles(rel: string, recursive: boolean): string {
    const { rootKey, lines } = this.collectEffectiveEntries(rel, recursive, "list_files");
    const out = [...lines].sort().join("\n");
    this.tracker.log({
      type: "code_analysis",
      path: rootKey,
      details: { after: out || "(empty)", toolName: "list_files" },
      status: "executed",
    });
    return out || "(empty)";
  }

  searchFiles(
    rootRel: string,
    globPattern: string,
    contentQuery?: string,
  ): string {
    this.assertNotExcluded(rootRel, "search_files");
    const rootAbs = this.resolveSafe(rootRel);
    const rootKey = path.relative(this.config.codebasePath, rootAbs).split(path.sep).join("/") || ".";
    const directoryPrefix = rootKey === "." ? "" : `${rootKey}/`;
    const onDisk = fs.existsSync(rootAbs);
    // Explicitly staged folders, including empty ones, are searchable before
    // approval. This mirrors the effective directory view used by list_files.
    const virtualDirectory = !onDisk && (this.stagedFolders.has(rootKey) ||
      [...this.overlay.keys(), ...this.stagedFolders].some(key => key.startsWith(directoryPrefix)));
    if (!onDisk && !virtualDirectory && !this.overlay.has(rootKey) && !this.deleted.has(rootKey))
      throw new Error(`search_files: root not found: ${rootRel}`);

    const results: string[] = [];
    // Globstar followed by "/" includes zero directories; "*" and "?" never
    // cross a path separator. Escape literal characters as they are consumed.
    const regexFromGlob = (glob: string): RegExp => {
      let pattern = "";
      for (let i = 0; i < glob.length; i++) {
        const char = glob[i]!;
        if (char === "*" && glob[i + 1] === "*") {
          i++;
          if (glob[i + 1] === "/") {
            i++;
            pattern += "(?:[^/]+/)*";
          } else {
            pattern += ".*";
          }
        } else if (char === "*") {
          pattern += "[^/]*";
        } else if (char === "?") {
          pattern += "[^/]";
        } else {
          pattern += char.replace(/[.+^${}()|[\]\\]/g, "\\$&");
        }
      }
      return new RegExp("^" + pattern + "$", "i");
    };
    const nameRe = regexFromGlob(globPattern.replace(/\\/g, "/"));

    const matchFile = (full: string) => {
      const relP = path
        .relative(this.config.codebasePath, full)
        .split(path.sep)
        .join("/");
      if (this.excluded(relP) || this.deleted.has(relP)) return;
      if (!nameRe.test(relP) && !nameRe.test(path.basename(full))) return;
      if (contentQuery) {
        if (!isProbablyTextFile(full)) return;
        let text: string;
        if (this.overlay.has(relP)) {
          text = this.overlay.get(relP)!;
          if (Buffer.byteLength(text, "utf8") > this.config.maxFileSizeToRead) return;
        } else {
          const stat = fs.statSync(full);
          if (!stat.isFile() || stat.size > this.config.maxFileSizeToRead) return;
          text = fs.readFileSync(full, "utf8");
        }
        if (!text.includes(contentQuery)) return;
      }
      results.push(relP);
    };

    const walk = (dir: string) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (this.excluded(path.relative(this.config.codebasePath, full))) continue;
        if (ent.isDirectory()) walk(full);
        else matchFile(full);
      }
    };

    if (virtualDirectory || (onDisk && fs.statSync(rootAbs).isDirectory())) {
      if (onDisk) walk(rootAbs);
      // Include staged files below this directory, even before they exist on disk.
      for (const key of this.overlay.keys()) {
        if (key.startsWith(directoryPrefix)) matchFile(this.resolveSafe(key));
      }
    } else {
      matchFile(rootAbs);
    }

    const out = [...new Set(results)].sort().join("\n");
    this.tracker.log({
      type: "code_analysis",
      path: this.norm(rootRel),
      details: { after: out || "(no matches)", toolName: "search_files" },
      status: "executed",
    });
    return out || "(no matches)";
  }

  analyzeCodebase(rootRel: string): string {
    const { rootKey, lines } = this.collectEffectiveEntries(rootRel, true, "analyze_codebase");
    // Count the effective path set directly, not the rendered list: filenames
    // can contain newlines. The requested root itself is not a subdirectory.
    let files = 0;
    let dirs = 0;
    for (const entry of lines) {
      if (entry.endsWith("/")) dirs++;
      else files++;
    }
    const summary = `Files: ${files} | Directories: ${dirs}`;
    this.tracker.log({
      type: "code_analysis",
      path: rootKey,
      details: { after: summary, toolName: "analyze_codebase" },
      status: "executed",
    });
    return summary;
  }

  queueShell(command: string): string {
    if (!this.config.tools.allowShellExecution)
      throw new Error("Shell execution disabled");
    this.tracker.log({
      Actiontype: "tool_execute",
      path: "shell",
      details: { command, toolName: "execute_shell" },
      status: "pending",
    });
    return `Shell queued: ${command}`;
  }
  skillRoots(): string[] {
    const extra =
      process.env.SKILLS_DIRS?.split(/[;]/)
        .map((s) => s.trim())
        .filter(Boolean) ?? [];
    return [
      ...extra,
      path.join(homedir(), ".cursor/skills-cursor"),
      path.join(homedir(), ".claude/skills"),
    ];
  }

  listSkills(): string {
    const lines: string[] = [];
    for (const root of this.skillRoots()) {
      if (!fs.existsSync(root)) continue;
      const walk = (dir: string) => {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, ent.name);
          if (ent.isDirectory()) walk(full);
          else if (ent.name === "SKILL.md") lines.push(full);
        }
      };
      walk(root);
    }
    const out = lines.sort().join("\n");
    this.tracker.log({
      Actiontype: "code_analysis",
      path: "skills",
      details: { after: out || "(none)", toolName: "list_skills" },
      status: "executed",
    });
    return out || "(none)";
  }

  readSkill(skillPath: string): string {
    const abs = path.isAbsolute(skillPath)
      ? path.normalize(skillPath)
      : path.normalize(path.resolve(this.config.codebasePath, skillPath));
    const allowed = this.skillRoots().some((root) => {
      const r = path.resolve(root);
      return abs === r || abs.startsWith(r + path.sep);
    });
    if (!allowed) throw new Error("read_skill: outside skill roots");
    const text = fs.readFileSync(abs, "utf8");
    this.tracker.log({
      Actiontype: "code_analysis",
      path: abs,
      details: { after: text, toolName: "read_skill" },
      status: "executed",
    });
    return text;
  }

  applyApprovedFromTracker(): { errors: string[] } {
    const errors: string[] = [];
    const all = [...this.tracker.getActions()];

    for (const a of all.filter(
      (x) => x.type === "folder_create" && x.status === "approved",
    )) {
      try {
        fs.mkdirSync(this.resolveSafe(a.path), { recursive: true });
      } catch (e) {
        errors.push(String(e));
      }
    }

    const fileOps = all
      .filter(
        (a) =>
          (a.type === "file_create" ||
            a.type === "file_modify" ||
            a.type === "file_delete") &&
          a.status === "approved",
      )
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const lastByPath = new Map<string, ActionLog>();
    for (const a of fileOps) lastByPath.set(this.norm(a.path), a);

    for (const [p, a] of lastByPath) {
      try {
        if (a.type === "file_delete")
          fs.rmSync(this.resolveSafe(p), { force: true });
        else {
          const target = this.resolveSafe(p);
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.writeFileSync(target, a.details.after ?? "", "utf8");
        }
      } catch (e) {
        errors.push(String(e));
      }
    }

    for (const a of all.filter(
      (x) => x.type === "tool_execute" && x.status === "approved",
    )) {
      const cmd = a.details.command;
      if (!cmd) continue;
      const r = spawnSync(cmd, {
        shell: true,
        cwd: this.config.codebasePath,
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
      });
      if (r.status && r.status !== 0)
        errors.push(`shell exit ${r.status}: ${cmd}`);
    }

    return { errors };
  }

  clearStaging(): void {
    this.overlay.clear();
    this.deleted.clear();
    this.stagedFolders.clear();
  }
}

