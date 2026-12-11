import Link from "next/link";

import { AutoRefresh } from "@/components/AutoRefresh";
import { BulkAssign, SelectCell, SelectHeader } from "@/components/BulkAssign";
import { ContactRow } from "@/components/ContactRow";
import { FilterBar } from "@/components/FilterBar";
import { Pagination } from "@/components/Pagination";
import { PlusIcon } from "@/components/icons";
import { VoiceQuickAdd } from "@/components/voice/VoiceQuickAdd";
import { Card, EmptyState, STAGE_TONE, StatusPill } from "@/components/ui";
import { api, qs } from "@/lib/api";
import { BUDGET_BANDS, splitBudgetBand } from "@/lib/budget";
import { budgetRange, fullName, relativeTime, stageLabel } from "@/lib/format";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/session";
import {
  BHK_OPTIONS,
  LISTING_TYPES,
  STAGES,
  type Contact,
  type Paged,
  type User,
} from "@/lib/types";

export const metadata = { title: "Leads · Balaji CRM" };

const SOURCES = [
  { value: "instagram", label: "Instagram" },
  { value: "walk_in", label: "Walk-in" },
  { value: "referral", label: "Referral" },
  { value: "portal", label: "Portal" },
  { value: "whatsapp_group", label: "WhatsApp" },
];

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  // Cold Callers have no access to the lead book or the inventory — the API
  // refuses both for this role. This redirect is a courtesy so a stale link or
  // a bookmark lands somewhere useful rather than on an error.
  if (user?.role === "cold_caller") redirect("/queue");
  const limit = 25;
  const offset = Number(params.offset ?? 0);
  // One control, two API parameters: a band is the pair of figures a person
  // actually means, and keeping it whole in the URL is what lets the filter bar
  // stay a plain select and the link stay shareable.
  const budget = splitBudgetBand(params.budget);

  const [contacts, staff] = await Promise.all([
    api<Paged<Contact>>(
      `/contacts${qs({
        limit,
        offset,
        q: params.q,
        stage: params.stage,
        source: params.source,
        owner_id: params.owner_id,
        bhk: params.bhk,
        listing_type: params.listing_type,
        budget_min: budget.min,
        budget_max: budget.max,
      })}`,
    ),
    user?.role === "owner" ? api<User[]>("/users") : Promise.resolve([]),
  ]);

  const selects = [
    { name: "stage", label: "Stage", options: STAGES },
    { name: "listing_type", label: "Rent / Buy", options: LISTING_TYPES },
    { name: "budget", label: "Budget", options: BUDGET_BANDS },
    { name: "bhk", label: "BHK", options: BHK_OPTIONS },
    { name: "source", label: "Source", options: SOURCES },
    ...(user?.role === "owner"
      ? [
          {
            name: "owner_id",
            label: "Assigned to",
            options: staff.map((s) => ({
              value: String(s.id),
              label: s.name,
            })),
          },
        ]
      : []),
  ];

  return (
    <div>
      <header className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl leading-tight text-ink">Leads</h1>
          <p className="tabular mt-0.5 text-sm text-slate">
            {contacts.total} {user?.role === "owner" ? "firm-wide" : "assigned to you"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {user?.role === "owner" && (
            <a
              href="/api/crm/contacts/export"
              className="tap hidden items-center rounded-pill border border-hairline bg-card px-4 text-sm font-semibold text-ink lg:flex"
            >
              Export CSV
            </a>
          )}
          {user && <VoiceQuickAdd role={user.role} />}
          <Link
            href="/contacts/new"
            className="tap flex items-center gap-2 rounded-pill bg-ink px-4 text-sm font-semibold text-white"
          >
            <PlusIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Add lead</span>
          </Link>
        </div>
      </header>

      <AutoRefresh seconds={30} />

      <FilterBar searchPlaceholder="Search name or phone" selects={selects} />

      <MaybeBulk
        staff={user?.role === "owner" ? staff : null}
        total={contacts.total}
        pageIds={contacts.items.map((c) => c.id)}
      >
        {contacts.items.length === 0 ? (
          <EmptyState
            title={
              params.q ||
              params.stage ||
              params.source ||
              params.budget ||
              params.bhk ||
              params.listing_type
                ? "No leads match these filters. Try clearing them."
                : "No leads assigned yet — ask the owner to assign leads, or add one you sourced yourself."
            }
            action={
              <Link
                href="/contacts/new"
                className="tap inline-flex items-center rounded-pill bg-ink px-5 text-sm font-semibold text-white"
              >
                Add a lead
              </Link>
            }
          />
        ) : (
          <>
            {/* Mobile keeps the sparse card list; laptop switches to a real table
                with more columns, because a mouse and a big screen make density
                an advantage rather than a burden. */}
            <Card className="px-5 lg:hidden">
              <ul className="divide-y divide-hairline">
                {contacts.items.map((contact, i) => (
                  <ContactRow key={contact.id} contact={contact} index={i} />
                ))}
              </ul>
            </Card>

            <Card className="hidden overflow-hidden lg:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-hairline bg-parchment text-left">
                    <SelectHeader />
                    {["Name", "Phone", "Budget", "Size", "Locations", "Stage", "Owner", "Last activity"].map(
                      (heading) => (
                        <th
                          key={heading}
                          className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate"
                        >
                          {heading}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {contacts.items.map((contact) => (
                    <tr key={contact.id} className="hover:bg-parchment/60">
                      <SelectCell id={contact.id} label={fullName(contact)} />
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/contacts/${contact.id}`}
                          className="font-semibold text-ink hover:text-sandstone-deep"
                        >
                          {fullName(contact)}
                        </Link>
                      </td>
                      <td className="tabular px-4 py-2.5 text-slate">
                        {contact.phone ?? "—"}
                      </td>
                      <td className="tabular px-4 py-2.5 text-slate">
                        {budgetRange(contact.budget_min, contact.budget_max)}
                        {contact.listing_type_interest === "rent" ? " /mo" : ""}
                      </td>
                      <td className="tabular px-4 py-2.5 text-slate">
                        {contact.bhk
                          ? `${contact.bhk >= 4 ? "4+" : contact.bhk} BHK`
                          : "—"}
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-2.5 text-slate">
                        {contact.preferred_locations?.join(", ") || "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusPill
                          label={stageLabel(contact.stage)}
                          tone={STAGE_TONE[contact.stage ?? "new"] ?? "neutral"}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-slate">
                        {contact.owner_name ?? "Unassigned"}
                      </td>
                      <td className="tabular px-4 py-2.5 text-slate">
                        {relativeTime(contact.last_activity_at ?? contact.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Pagination
              total={contacts.total}
              limit={contacts.limit}
              offset={contacts.offset}
            />
          </>
        )}
      </MaybeBulk>
    </div>
  );
}

/** Bulk assignment is the owner's alone; everyone else gets the plain list. */
function MaybeBulk({
  staff,
  total,
  pageIds,
  children,
}: {
  staff: User[] | null;
  total: number;
  pageIds: number[];
  children: React.ReactNode;
}) {
  if (!staff) return children;
  return (
    <BulkAssign staff={staff} total={total} pageIds={pageIds}>
      {children}
    </BulkAssign>
  );
}
