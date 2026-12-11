import type { Ticket } from "./types.js";

const GH = /github\.com\/([\w.-]+)\/([\w.-]+)\/(issues|pull)\/(\d+)/i;
const JIRA = /\b([A-Z][A-Z0-9]+-\d+)\b/;

/** Parses pasted ticket text or a link. Pure, works offline. */
export function parseTicket(raw: string): Ticket {
  const text = raw.trim();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const gh = text.match(GH);
  if (gh) {
    const [, owner, repo, kind, n] = gh;
    const title = lines.find((l) => !GH.test(l)) ?? `${repo} #${n}`;
    return { key: `#${n}`, ref: `${owner}/${repo}#${n}`, provider: "github", title, body: text.slice(0, 2000),
      kind: kind === "pull" ? "pull request" : "issue" };
  }
  const j = text.match(JIRA);
  if (j) {
    const key = j[1]!;
    const first = lines[0] ?? "";
    const title = first.replace(/https?:\/\/\S+/g, "").replace(key, "").replace(/^[\s:–-]+/, "").trim() || (lines[1] ?? key);
    return { key, ref: key, provider: "jira", title, body: text.slice(0, 2000), kind: "ticket" };
  }
  return { title: lines[0] ?? "", body: text.slice(0, 2000), kind: "task" };
}

/** Developer-flavoured steps for a ticket. */
export function ticketSteps(t: Ticket): string[] {
  const branch = (t.key ?? "task").replace(/^#/, "issue-").toLowerCase();
  if (t.kind === "pull request")
    return [`Check out the PR branch for ${t.key ?? t.title}`, "Read the description and the first changed file",
      "Run the tests locally", "Leave one comment on the riskiest change", "Approve or request changes"];
  return [`Create branch ${branch} and reproduce: ${t.title}`, "Write down the first error or the exact gap",
    "Find the code that owns it", "Write a failing test that shows it", "Make the smallest change that passes",
    `Open a PR that mentions ${t.key ?? "the task"}`];
}
