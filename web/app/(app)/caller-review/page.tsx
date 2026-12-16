import { redirect } from "next/navigation";

import { AutoRefresh } from "@/components/AutoRefresh";
import { CallerReviewList } from "@/components/CallerReviewList";
import { FilterBar } from "@/components/FilterBar";
import { Pagination } from "@/components/Pagination";
import { Card, EmptyState } from "@/components/ui";
import { api, qs } from "@/lib/api";
import { SESSION_EXPIRED_ROUTE, getCurrentUser } from "@/lib/session";
import { CALL_OUTCOMES, type CallerReview } from "@/lib/types";

export const metadata = { title: "Cold Caller Review · Balaji CRM" };

const PERIODS = [
  { value: "1", label: "Today" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
];

export default async function CallerReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(SESSION_EXPIRED_ROUTE);
  if (user.role !== "owner") redirect("/");

  const filters = {
    caller_id: params.caller_id,
    days: params.days,
    outcome: params.outcome,
  };
  const review = await api<CallerReview>(
    `/owner/caller-review${qs({ ...filters, limit: 25, offset: Number(params.offset ?? 0) })}`,
  );

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl leading-tight text-ink">
            Cold Caller Review
          </h1>
          <p className="tabular mt-0.5 text-sm text-slate">
            {review.total} number{review.total === 1 ? "" : "s"}
          </p>
        </div>
        <a
          href={`/api/crm/owner/caller-review/export${qs(filters)}`}
          download
          className="tap flex shrink-0 items-center rounded-pill border border-hairline bg-card px-4 text-sm font-semibold text-ink"
        >
          Download CSV
        </a>
      </header>

      <AutoRefresh seconds={60} />

      <FilterBar
        showSearch={false}
        selects={[
          {
            name: "caller_id",
            label: "Caller",
            options: review.callers.map((c) => ({
              value: String(c.id),
              label: c.name,
            })),
          },
          { name: "days", label: "Any date", options: PERIODS },
          {
            name: "outcome",
            label: "Outcome",
            options: [
              { value: "not_called", label: "Not called" },
              ...CALL_OUTCOMES,
            ],
          },
        ]}
      />

      {review.items.length === 0 ? (
        <EmptyState title="Nothing here. Assign leads to a cold caller, or try other filters." />
      ) : (
        <>
          <Card className="px-5">
            <CallerReviewList rows={review.items} />
          </Card>
          <Pagination
            total={review.total}
            limit={review.limit}
            offset={review.offset}
          />
        </>
      )}
    </div>
  );
}
