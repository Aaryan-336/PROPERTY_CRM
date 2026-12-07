"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Card, SectionHeading } from "@/components/ui";
import {
  DEFAULT_MESSAGE,
  PLACEHOLDERS,
  fillMessage,
  unknownPlaceholders,
} from "@/lib/whatsapp";

const MAX_LENGTH = 1000;

// A made-up lead, only to show what the placeholders turn into.
const SAMPLE = {
  first_name: "Priya",
  last_name: "Shah",
  budget_min: "20000000",
  budget_max: "40000000",
  bhk: 3,
  preferred_locations: ["Malad West"],
  property_type_interest: "apartment",
  listing_type_interest: "outright" as const,
};

/** The one message behind every WhatsApp button, for the whole team. */
export function WhatsAppMessage({
  saved,
  senderName,
}: {
  saved: string;
  senderName: string;
}) {
  const router = useRouter();
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(saved);
  const [stored, setStored] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unknown = unknownPlaceholders(text);
  const changed = text.trim() !== stored;
  const submittable =
    changed && text.trim().length > 0 && unknown.length === 0 && !busy;

  function insert(key: string) {
    const field = box.current;
    if (!field) return;
    field.setRangeText(
      `{${key}}`,
      field.selectionStart,
      field.selectionEnd,
      "end",
    );
    setText(field.value);
    field.focus();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);

    const template = text.trim();
    const res = await fetch("/api/crm/settings/message-template", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template }),
    }).catch(() => null);

    if (!res || !res.ok) {
      const body = await res?.json().catch(() => null);
      setError(body?.error?.message ?? "Could not save the message.");
    } else {
      setText(template);
      setStored(template);
      setDone(true);
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <Card className="p-5">
      <SectionHeading
        title="WhatsApp message"
        hint="Sent by the whole team's WhatsApp buttons"
      />
      <form onSubmit={submit} className="space-y-3">
        <textarea
          ref={box}
          aria-label="WhatsApp message"
          rows={6}
          maxLength={MAX_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-tile border border-hairline bg-card px-4 py-3 text-[16px] outline-none focus:border-sandstone focus:ring-2 focus:ring-sandstone-soft"
        />

        <div className="flex flex-wrap gap-2">
          {Object.entries(PLACEHOLDERS).map(([key, { label }]) => (
            <button
              key={key}
              type="button"
              onClick={() => insert(key)}
              className="tap rounded-pill border border-hairline bg-card px-3 text-xs font-semibold text-ink"
            >
              + {label}
            </button>
          ))}
        </div>
        <p className="text-[11px] leading-relaxed text-slate">
          Words in {"{braces}"} are filled in for each lead. To choose what is
          said when a lead has no value, write it after a bar:{" "}
          {"{area|Malad West}"}.
        </p>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate">
            Preview for a sample lead
          </p>
          <p className="whitespace-pre-wrap break-words rounded-tile bg-parchment px-4 py-3 text-sm text-ink">
            {fillMessage(text, SAMPLE, senderName)}
          </p>
        </div>

        {unknown.length > 0 && (
          <p role="alert" className="text-xs text-signal">
            Not a placeholder: {unknown.map((key) => `{${key}}`).join(", ")}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-tile bg-signal-soft px-4 py-2.5 text-sm text-signal"
          >
            {error}
          </p>
        )}
        {done && !changed && (
          <p
            role="status"
            className="rounded-tile bg-teal-soft px-4 py-2.5 text-sm text-teal"
          >
            Saved. Every WhatsApp button now sends this.
          </p>
        )}

        <button
          type="submit"
          disabled={!submittable}
          className="tap w-full rounded-pill bg-ink px-5 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save message"}
        </button>
        {text !== DEFAULT_MESSAGE && (
          <button
            type="button"
            onClick={() => setText(DEFAULT_MESSAGE)}
            className="tap w-full text-xs font-semibold text-slate"
          >
            Start over from the default
          </button>
        )}
      </form>
    </Card>
  );
}
