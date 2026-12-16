"use client";

import Link from "next/link";
import { useState } from "react";

import { OUTCOME_TONE, StatusPill, TEMPERATURE_TONE } from "@/components/ui";
import { clockTime, dayStamp, outcomeLabel, relativeTime } from "@/lib/format";
import type { CallLog, Paged, ReviewRow } from "@/lib/types";

/** One row per number; tapping it opens every call logged on that number. */
export function CallerReviewList({ rows }: { rows: ReviewRow[] }) {
  return (
    <ul className="divide-y divide-hairline">
      {rows.map((row) => (
        <Row key={row.contact_id} row={row} />
      ))}
    </ul>
  );
}

function Row({ row }: { row: ReviewRow }) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<CallLog[] | null>(null);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    setOpen(!open);
    if (open) return;
    // Fetched on every opening: the callers are working while this is read.
    setFailed(false);
    const res = await fetch(
      `/api/crm/calls?contact_id=${row.contact_id}&limit=50`,
    ).catch(() => null);
    if (!res?.ok) return setFailed(true);
    setHistory(((await res.json()) as Paged<CallLog>).items);
  }

  return (
    <li className="py-3">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">
            {row.name}
          </span>
          <span className="tabular block text-xs text-slate">
            {row.phone ?? "No phone"}
          </span>
          {row.remark && (
            <span className="mt-1 block whitespace-pre-line break-words text-sm text-ink">
              {row.remark}
            </span>
          )}
          <span className="tabular mt-1 block text-[11px] text-slate">
            {row.calls > 0
              ? `${row.calls} call${row.calls === 1 ? "" : "s"} · ${row.last_caller} · ${relativeTime(row.last_called_at)}`
              : `With ${row.assigned_to.join(", ") || "nobody now"}`}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <StatusPill
            label={row.outcome ? outcomeLabel(row.outcome) : "Not called"}
            tone={(row.outcome && OUTCOME_TONE[row.outcome]) || "neutral"}
          />
          {row.temperature && (
            <StatusPill
              label={row.temperature}
              tone={TEMPERATURE_TONE[row.temperature] ?? "neutral"}
            />
          )}
        </span>
      </button>

      {open && (
        <div className="mt-2 rounded-tile bg-parchment px-3.5 py-3">
          {failed ? (
            <p className="text-xs text-signal">Could not load the history.</p>
          ) : history === null ? (
            <p className="text-xs text-slate">Loading…</p>
          ) : history.length === 0 ? (
            <p className="text-xs text-slate">No calls logged yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {history.map((call) => (
                <li key={call.id} className="text-xs">
                  <p className="tabular text-slate">
                    {dayStamp(call.created_at)}, {clockTime(call.created_at)} ·{" "}
                    {call.caller_name} · {outcomeLabel(call.outcome)}
                  </p>
                  {call.notes && (
                    <p className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">
                      {call.notes}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Link
            href={`/contacts/${row.contact_id}`}
            className="tap mt-2 inline-flex items-center text-xs font-semibold text-sandstone-deep"
          >
            Open lead
          </Link>
        </div>
      )}
    </li>
  );
}
