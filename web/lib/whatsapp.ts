import { budgetRange, titleCase } from "./format";
import type { Contact } from "./types";

/** What the WhatsApp button sends until the owner writes their own from the
 *  account page. */
export const DEFAULT_MESSAGE =
  "Hi {name}, this is Balaji Realty. Thanks for your enquiry. When would be a good time to talk?";

type Lead = Partial<
  Pick<
    Contact,
    | "phone"
    | "first_name"
    | "last_name"
    | "budget_min"
    | "budget_max"
    | "bhk"
    | "preferred_locations"
    | "property_type_interest"
    | "listing_type_interest"
  >
>;

type Placeholder = {
  label: string;
  /** Used when the lead has no value and the message names no fallback. */
  fallback: string;
  value: (lead: Lead, senderName: string | null) => string | null | undefined;
};

export const PLACEHOLDERS: Record<string, Placeholder> = {
  name: {
    label: "First name",
    fallback: "there",
    value: (lead) => lead.first_name,
  },
  full_name: {
    label: "Full name",
    fallback: "there",
    value: (lead) =>
      [lead.first_name, lead.last_name].filter(Boolean).join(" "),
  },
  my_name: {
    label: "Your name",
    fallback: "the team",
    value: (_, senderName) => senderName?.trim().split(/\s+/)[0],
  },
  budget: {
    label: "Budget",
    fallback: "your budget",
    value: (lead) =>
      lead.budget_min || lead.budget_max
        ? budgetRange(lead.budget_min, lead.budget_max)
        : null,
  },
  bhk: {
    label: "BHK",
    fallback: "home",
    value: (lead) =>
      lead.bhk ? `${lead.bhk >= 4 ? "4+" : lead.bhk} BHK` : null,
  },
  area: {
    label: "Preferred area",
    fallback: "your preferred area",
    value: (lead) => lead.preferred_locations?.join(", "),
  },
  property_type: {
    label: "Property type",
    fallback: "property",
    value: (lead) =>
      lead.property_type_interest
        ? titleCase(lead.property_type_interest).toLowerCase()
        : null,
  },
  rent_or_buy: {
    label: "Rent or buy",
    fallback: "buy or rent",
    value: (lead) =>
      lead.listing_type_interest === "rent"
        ? "rent"
        : lead.listing_type_interest === "outright"
          ? "buy"
          : null,
  },
};

// {field} or {field|text to use when the lead has none}
const TOKEN = /\{([a-z_]+)(?:\|([^{}]*))?\}/gi;

/** Names in braces that are not placeholders, so a typo is caught before it
 *  reaches a client as literal text. */
export function unknownPlaceholders(template: string): string[] {
  return [...template.matchAll(TOKEN)]
    .map((match) => match[1])
    .filter((key) => !Object.hasOwn(PLACEHOLDERS, key.toLowerCase()));
}

export function fillMessage(
  template: string,
  lead: Lead,
  senderName: string | null,
): string {
  return template.replace(TOKEN, (token, key: string, fallback?: string) => {
    const name = key.toLowerCase();
    if (!Object.hasOwn(PLACEHOLDERS, name)) return token;
    const placeholder = PLACEHOLDERS[name];
    const value = placeholder.value(lead, senderName)?.trim();
    return value || (fallback ?? placeholder.fallback);
  });
}

/** Digits only, with India's +91 added to a bare 10-digit mobile number. */
function waNumber(phone: string): string | null {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

/** A wa.me link that opens a chat with the lead and the message ready to send,
 *  or null when the lead has no usable number (or it is hidden by masking). */
export function whatsappLink(
  template: string,
  lead: Lead,
  senderName: string | null,
): string | null {
  const number = lead.phone ? waNumber(lead.phone) : null;
  if (!number) return null;
  const text = fillMessage(template, lead, senderName);
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
