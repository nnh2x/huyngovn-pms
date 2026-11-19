import { spawnSync } from "node:child_process";

export type CommandResult = {
  ok: boolean;
  code: number | null;
  stdout: string;
  stderr: string;
};

export function run(
  command: string,
  args: string[],
  cwd: string,
  env?: NodeJS.ProcessEnv,
): CommandResult {
  const result = spawnSync(command, args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  return {
    ok: result.status === 0,
    code: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export function repoRoot(): string {
  const fromEnv = process.env.GITHUB_WORKSPACE ?? process.env.PMS_REPO_ROOT;
  if (fromEnv) return fromEnv;
  return run("git", ["rev-parse", "--show-toplevel"], process.cwd()).stdout.trim();
}