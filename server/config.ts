import { homedir } from "node:os";
import { join } from "node:path";

/** Where projects and the agent's own state live. */
export const HOME = Bun.env.WORK_HOME ?? join(homedir(), "cowork");
export const STATE = join(HOME, ".work");
export const PORT = Number(Bun.env.AGENT_PORT ?? 3141);
export const MODEL = {
  provider: "openrouter",
  modelId: Bun.env.WORK_MODEL ?? "deepseek/deepseek-v4.1-flash-1017",
};
