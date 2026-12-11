/**
 * Group-only reporting. Any group with fewer than K members is suppressed so no
 * person can be singled out. Universities only ever receive this output.
 */
export const K_ANON = 10;

export interface GroupRow { group: string; members: number; value: number }
export type SafeRow = { group: string; members: number; value: number } | { group: string; hidden: true };

export function suppressSmallGroups(rows: GroupRow[], k = K_ANON): SafeRow[] {
  return rows.map((r) => (r.members < k ? { group: r.group, hidden: true as const } : r));
}

/** Aggregate per-user values into groups, then suppress. Input user ids never appear in the output. */
export function aggregate(records: { userId: string; group: string; value: number }[], k = K_ANON): SafeRow[] {
  const m = new Map<string, { users: Set<string>; sum: number }>();
  for (const r of records) {
    const g = m.get(r.group) ?? { users: new Set(), sum: 0 };
    g.users.add(r.userId);
    g.sum += r.value;
    m.set(r.group, g);
  }
  return suppressSmallGroups(
    [...m].map(([group, g]) => ({ group, members: g.users.size, value: Math.round((g.sum / g.users.size) * 10) / 10 })), k);
}
