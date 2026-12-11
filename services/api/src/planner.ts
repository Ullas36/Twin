import { PLAN_PROMPT, type PlanProvider } from "@twin/core";
import type { Fetch } from "./integrations/oauth.js";

/** Cloud planner via the Anthropic Messages API. Only used when the client is not in Private mode. */
export function anthropicPlanner(apiKey: string, model: string, f: Fetch = fetch): PlanProvider {
  return {
    name: "cloud-model",
    async plan(task, signal) {
      const r = await f("https://api.anthropic.com/v1/messages", {
        method: "POST", signal,
        headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: 400, messages: [{ role: "user", content: PLAN_PROMPT(task) + " Reply with JSON only." }] }),
      });
      if (!r.ok) throw new Error(`planner ${r.status}`);
      const j = (await r.json()) as { content?: { type: string; text?: string }[] };
      const text = j.content?.find((c) => c.type === "text")?.text ?? "";
      const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
      return (JSON.parse(json) as { steps: string[] }).steps;
    },
  };
}
