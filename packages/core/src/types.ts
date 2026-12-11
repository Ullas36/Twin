export type Step = string;

export interface Plan {
  steps: Step[];
  /** Where the plan came from. "rules" never leaves the device. */
  source: "rules" | "local-model" | "cloud-model";
  why?: string;
}

export type TicketKind = "issue" | "pull request" | "ticket" | "task";

export interface Ticket {
  key?: string;
  title: string;
  body: string;
  kind: TicketKind;
  provider?: "github" | "jira";
  /** owner/repo#n for GitHub, PROJ-123 for Jira */
  ref?: string;
}

export interface CalendarEvent {
  /** epoch ms */
  start: number;
  summary: string;
  source?: "ics" | "google" | "microsoft" | "manual";
}
