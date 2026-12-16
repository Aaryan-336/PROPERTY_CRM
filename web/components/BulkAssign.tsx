"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";

import { Sheet } from "@/components/Sheet";
import { splitBudgetBand } from "@/lib/budget";
import { roleLabel } from "@/lib/format";
import type { User } from "@/lib/types";

/** `all` means every lead matching the filters, including pages not on screen.
 *  `filters` records which filters the choice was made under. */
type Selection = { filters: string; ids: number[]; all: boolean };

const BulkContext = createContext<{
  selecting: boolean;
  has: (id: number) => boolean;
  all: boolean;
  toggle: (id: number) => void;
} | null>(null);

const MODES = [
  {
    value: "split",
    label: "Split between them",
    hint: "Dealt out evenly, one person per lead. A cold caller is added for calling and the agent keeps the lead. Picking an agent moves it to them.",
  },
  {
    value: "share",
    label: "Everyone gets all",
    hint: "Everyone ticked can work every lead. Owners stay as they are.",
  },
] as const;

/** Owner-only: pick leads on the list and hand them to staff in one go. */
export function BulkAssign({
  staff,
  total,
  pageIds,
  children,
}: {
  staff: User[];
  total: number;
  pageIds: number[];
  children: ReactNode;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const query = new URLSearchParams(params.toString());
  query.delete("offset");
  const filters = query.toString();

  const [selecting, setSelecting] = useState(false);
  const [selection, setSelection] = useState<Selection>({ filters, ids: [], all: false });
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<number[]>([]);
  const [mode, setMode] = useState<(typeof MODES)[number]["value"]>("split");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // Changing a filter drops the selection: nobody should assign rows they
  // picked under a different view and can no longer see.
  const current: Selection =
    selection.filters === filters ? selection : { filters, ids: [], all: false };
  const count = current.all ? total : current.ids.length;

  const assignable = staff.filter((s) => !s.deleted_at && s.role !== "owner");
  const callers = assignable.filter((s) => s.role === "cold_caller");

  const select = (ids: number[], all = false) => setSelection({ filters, ids, all });

  function stop() {
    setSelecting(false);
    select([]);
  }

  async function assign() {
    setBusy(true);
    setError(null);

    const budget = splitBudgetBand(params.get("budget") ?? undefined);
    const number = (name: string) =>
      params.get(name) ? Number(params.get(name)) : null;

    const res = await fetch("/api/crm/contacts/bulk-assign", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...(current.all
          ? {
              filters: {
                q: params.get("q"),
                stage: params.get("stage"),
                source: params.get("source"),
                listing_type: params.get("listing_type"),
                owner_id: number("owner_id"),
                bhk: number("bhk"),
                budget_min: budget.min ?? null,
                budget_max: budget.max ?? null,
              },
            }
          : { contact_ids: current.ids }),
        user_ids: people,
        mode,
        note: note.trim() || null,
      }),
    }).catch(() => null);

    const body = await res?.json().catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      setError(body?.error?.message ?? "Could not assign the leads.");
      return;
    }

    const result = body as {
      leads: number;
      assignees: { name: string; leads: number }[];
    };
    setDone(
      `Assigned ${result.leads} lead${result.leads === 1 ? "" : "s"}. ` +
        result.assignees.map((a) => `${a.name}: ${a.leads} new`).join(", "),
    );
    setOpen(false);
    setNote("");
    stop();
    router.refresh();
  }

  const link = "tap rounded-pill border border-hairline bg-card px-4 text-sm font-semibold text-ink";

  return (
    <BulkContext.Provider
      value={{
        selecting,
        all: current.all,
        has: (id) => current.all || current.ids.includes(id),
        toggle: (id) =>
          select(
            current.ids.includes(id)
              ? current.ids.filter((x) => x !== id)
              : [...current.ids, id],
          ),
      }}
    >
      {total > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {selecting ? (
            <>
              <span className="tabular mr-1 text-sm font-semibold text-ink">
                {count} selected
              </span>
              {!current.all && (
                <button
                  type="button"
                  className={link}
                  onClick={() => select([...new Set([...current.ids, ...pageIds])])}
                >
                  Select this page
                </button>
              )}
              {!current.all && (
                <button type="button" className={link} onClick={() => select([], true)}>
                  Select all {total}
                </button>
              )}
              {count > 0 && (
                <button type="button" className={link} onClick={() => select([])}>
                  Clear
                </button>
              )}
              <button type="button" className={link} onClick={stop}>
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className={link}
              onClick={() => {
                setDone(null);
                setSelecting(true);
              }}
            >
              Select to assign
            </button>
          )}
        </div>
      )}

      {done && (
        <p role="status" className="mb-3 rounded-tile bg-teal-soft px-4 py-2.5 text-sm text-teal">
          {done}
        </p>
      )}

      {children}

      {selecting && count > 0 && (
        <div className="above-dock pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4 lg:bottom-6">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setOpen(true);
            }}
            className="tap pointer-events-auto w-full max-w-md rounded-pill bg-sandstone px-6 text-[15px] font-semibold text-white shadow-float"
          >
            Assign {count} lead{count === 1 ? "" : "s"}
          </button>
        </div>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Assign leads"
        subtitle={`${count} lead${count === 1 ? "" : "s"} selected`}
      >
        {assignable.length === 0 ? (
          <p className="rounded-tile bg-signal-soft px-4 py-3 text-sm text-signal">
            There are no agents or cold callers to assign to. Add staff on the
            Team screen first.
          </p>
        ) : (
          <>
            {callers.length > 0 && (
              <button
                type="button"
                className={`${link} mb-3`}
                onClick={() => setPeople(callers.map((c) => c.id))}
              >
                Tick all cold callers ({callers.length})
              </button>
            )}
            <ul className="space-y-2">
              {assignable.map((member) => (
                <li key={member.id}>
                  <label className="tap flex cursor-pointer items-center gap-3 rounded-tile border border-hairline bg-card px-4 py-3">
                    <input
                      type="checkbox"
                      checked={people.includes(member.id)}
                      onChange={() =>
                        setPeople((prev) =>
                          prev.includes(member.id)
                            ? prev.filter((x) => x !== member.id)
                            : [...prev, member.id],
                        )
                      }
                      className="h-5 w-5 shrink-0 accent-sandstone"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                      {member.name}
                    </span>
                    <span className="text-xs text-slate">{roleLabel(member.role)}</span>
                  </label>
                </li>
              ))}
            </ul>

            <fieldset className="mt-4 space-y-2">
              <legend className="mb-2 text-xs font-semibold text-slate">How</legend>
              {MODES.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer gap-3 rounded-tile border border-hairline bg-card px-4 py-3"
                >
                  <input
                    type="radio"
                    name="bulk-mode"
                    checked={mode === option.value}
                    onChange={() => setMode(option.value)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-sandstone"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink">
                      {option.label}
                    </span>
                    <span className="block text-xs text-slate">{option.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={280}
              aria-label="Note (optional)"
              placeholder="Note (optional)"
              className="mt-4 w-full rounded-tile border border-hairline bg-card px-4 py-3 text-[16px] outline-none focus:border-sandstone focus:ring-2 focus:ring-sandstone-soft"
            />

            {error && (
              <p role="alert" className="mt-3 rounded-tile bg-signal-soft px-4 py-2.5 text-sm text-signal">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={assign}
              disabled={busy || people.length === 0 || count === 0}
              className="tap mt-4 w-full rounded-pill bg-sandstone px-5 text-[15px] font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Assigning…" : `Assign ${count} lead${count === 1 ? "" : "s"}`}
            </button>
          </>
        )}
      </Sheet>
    </BulkContext.Provider>
  );
}

/** A lead's checkbox. Renders nothing outside selection mode. */
export function SelectBox({ id, label }: { id: number; label: string }) {
  const bulk = useContext(BulkContext);
  if (!bulk?.selecting) return null;
  return (
    <label className="tap flex shrink-0 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        aria-label={`Select ${label}`}
        checked={bulk.has(id)}
        disabled={bulk.all}
        onChange={() => bulk.toggle(id)}
        className="h-5 w-5 accent-sandstone"
      />
    </label>
  );
}

export function SelectHeader() {
  const bulk = useContext(BulkContext);
  return bulk?.selecting ? (
    <th className="w-10 px-2">
      <span className="sr-only">Select</span>
    </th>
  ) : null;
}

export function SelectCell({ id, label }: { id: number; label: string }) {
  const bulk = useContext(BulkContext);
  return bulk?.selecting ? (
    <td className="w-10 px-2">
      <SelectBox id={id} label={label} />
    </td>
  ) : null;
}
