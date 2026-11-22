/**
 * When a renewal bought now would end. The server's rule (`SubscriptionTermPolicy.PlanTerm`):
 * the new term runs from the later of the current end and now, for the renewal's months, and
 * .NET `AddMonths` keeps the day unless the target month is shorter. Shown only — the server
 * sets the real date when the renewal activates.
 */
export function renewalEndsAt(endsAt: string, months: number, now: number): string {
  const anchor = new Date(Math.max(Date.parse(endsAt), now));
  const day = anchor.getUTCDate();
  anchor.setUTCDate(1);
  anchor.setUTCMonth(anchor.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0)).getUTCDate();
  anchor.setUTCDate(Math.min(day, lastDay));
  return anchor.toISOString();
}
