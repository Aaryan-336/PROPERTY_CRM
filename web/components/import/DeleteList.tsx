"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Remove an uploaded list and its numbers. Asks first, with the count. */
export function DeleteList({
  id,
  name,
  size,
  leads,
}: {
  id: number;
  name: string;
  size: number;
  leads: number;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [includeLeads, setIncludeLeads] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doomed = includeLeads ? size : size - leads;

  async function remove() {
    setBusy(true);
    setError(null);
    const res = await fetch(
      `/api/crm/lead-batches/${id}?include_leads=${includeLeads}`,
      { method: "DELETE" },
    ).catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      setError("Could not delete the list. Try again in a moment.");
      return;
    }
    router.refresh();
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="tap mt-2 self-start text-xs font-semibold text-signal underline-offset-4 hover:underline"
      >
        Delete list
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-tile bg-signal-soft px-3.5 py-3">
      <p className="text-xs leading-relaxed text-signal">
        Delete <strong>{name}</strong> and {doomed} number
        {doomed === 1 ? "" : "s"}? They leave every lead list and call queue.
        This cannot be undone from the app.
      </p>
      {leads > 0 && (
        <label className="mt-2 flex items-center gap-2 text-xs text-signal">
          <input
            type="checkbox"
            checked={includeLeads}
            onChange={(e) => setIncludeLeads(e.target.checked)}
            className="h-4 w-4"
          />
          Also delete the {leads} marked as leads
        </label>
      )}
      {error && <p className="mt-2 text-xs font-semibold text-signal">{error}</p>}
      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="tap rounded-pill bg-signal px-4 text-xs font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Deleting…" : "Yes, delete"}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirming(false);
            setError(null);
          }}
          className="tap rounded-pill border border-hairline bg-card px-4 text-xs font-semibold text-ink"
        >
          Keep it
        </button>
      </div>
    </div>
  );
}
