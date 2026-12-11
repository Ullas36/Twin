import type { Ticket } from "@twin/core";
import type { Fetch } from "./oauth.js";

/** Flattens Atlassian Document Format to plain text. */
export function adfText(n: unknown): string {
  if (!n || typeof n !== "object") return "";
  const o = n as { text?: string; content?: unknown[]; type?: string };
  const inner = (o.content ?? []).map(adfText).join(o.type === "doc" ? "\n" : "");
  return (o.text ?? "") + inner + (o.type === "paragraph" ? "\n" : "");
}

export async function jiraIssue(token: string, cloudId: string, key: string, f: Fetch = fetch): Promise<Ticket> {
  if (!/^[A-Z][A-Z0-9]+-\d+$/.test(key)) throw new Error("bad Jira key");
  const r = await f(`https://api.atlassian.com/ex/jira/${encodeURIComponent(cloudId)}/rest/api/3/issue/${key}?fields=summary,description`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/json" } });
  if (!r.ok) throw new Error(`jira ${r.status}`);
  const j = (await r.json()) as { key: string; fields: { summary: string; description?: unknown } };
  return { key: j.key, ref: j.key, provider: "jira", kind: "ticket", title: j.fields.summary,
    body: adfText(j.fields.description).trim().slice(0, 2000) };
}

export async function githubIssue(token: string, ref: string, f: Fetch = fetch): Promise<Ticket> {
  const m = ref.match(/^([\w.-]+)\/([\w.-]+)#(\d+)$/);
  if (!m) throw new Error("ref must look like owner/repo#123");
  const [, o, r, n] = m;
  const res = await f(`https://api.github.com/repos/${o}/${r}/issues/${n}`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" } });
  if (!res.ok) throw new Error(`github ${res.status}`);
  const j = (await res.json()) as { number: number; title: string; body?: string | null; pull_request?: unknown };
  return { key: `#${j.number}`, ref, provider: "github", kind: j.pull_request ? "pull request" : "issue",
    title: j.title, body: (j.body ?? "").slice(0, 2000) };
}
