export type Role = "owner" | "manager" | "agent" | "cold_caller";

export type User = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  is_available: boolean | null;
  created_at?: string;
  deleted_at?: string | null;
};

export type Assignee = {
  user_id: number;
  name: string;
  role: Role;
  assigned_by_name: string | null;
  created_at: string;
  note: string | null;
};

export type Contact = {
  id: number;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  contact_details_masked: boolean;
  /** False for an imported number nobody has flagged as a lead yet. */
  is_lead: boolean;
  batch_id: number | null;
  /** Staff working this lead in addition to its owner. Usually empty. */
  assignees: Assignee[];
  lead_source: string | null;
  campaign: string | null;
  budget_min: string | null;
  budget_max: string | null;
  preferred_locations: string[] | null;
  property_type_interest: string | null;
  /** 'rent' or 'outright' — the same two words inventory uses. */
  listing_type_interest: string | null;
  /** Bedrooms wanted. 4 means "4 or more", as it does on inventory. */
  bhk: number | null;
  buyer_type: string | null;
  remarks: string | null;
  lead_score: number | null;
  stage: string | null;
  owner_id: number | null;
  owner_name: string | null;
  created_at: string;
  updated_at: string;
  last_activity_at: string | null;
};

/**
 * The sizes a lead can ask for.
 *
 * Same four rungs the inventory filter offers, so "3 BHK" on a lead and "3 BHK"
 * on a listing are the same question — and 4 is the open top end on both,
 * rather than a lead asking for a 5BHK falling through the floor.
 */
export const BHK_OPTIONS = [
  { value: "1", label: "1 BHK" },
  { value: "2", label: "2 BHK" },
  { value: "3", label: "3 BHK" },
  { value: "4", label: "4+ BHK" },
] as const;

/**
 * Renting or buying — the question that splits the book in half.
 *
 * Same two words as `properties.listing_type`, so a lead's answer and a
 * listing's answer are comparable without a translation step.
 */
export const LISTING_TYPES = [
  { value: "rent", label: "Rent" },
  { value: "outright", label: "Outright" },
] as const;

export type Property = {
  id: number;
  title: string | null;
  location: string;
  building: string | null;
  property_type: string | null;
  listing_type: "rent" | "outright";
  price: string | null;
  status: string | null;
  source: string | null;
  posted_by_agent_id: number | null;
  posted_by_name: string | null;
  created_at: string;
  showing_count: number | null;

  // Phase 3: populated on WhatsApp-sourced listings, null on manual ones.
  bhk: number | null;
  area_sqft: number | null;
  furnishing: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  source_group: string | null;
  raw_message: string | null;
  extraction_confidence: number | null;
  review_state: string | null;
  last_seen_at: string | null;
  /** Times this listing has been seen across all monitored groups. */
  sighting_count: number | null;
};

export type PropertyMatch = {
  property: Property;
  score: number;
  /** Why this was suggested. Shown verbatim — an opaque score isn't trusted. */
  reasons: string[];
};

export type PropertySource = {
  id: number;
  property_id: number;
  message_id: number | null;
  group_name: string | null;
  posted_by_name: string | null;
  posted_by_phone: string | null;
  raw_message: string | null;
  relation: "origin" | "duplicate" | string;
  match_score: number | null;
  seen_at: string;
};

export type UserWorkload = {
  user: User;
  active_leads: number;
  open_tasks: number;
  overdue_tasks: number;
  calls_last_7d: number;
  showings_last_7d: number;
  last_active_at: string | null;
};

export type WhatsAppGroup = {
  id: number;
  group_jid: string;
  name: string;
  note: string | null;
  is_active: boolean;
  created_at: string;
  last_message_at: string | null;
  message_count: number;
  listing_count: number;
  pending_count: number | null;
};

export type WhatsAppMessage = {
  id: number;
  group_id: number;
  group_name: string | null;
  sender_name: string | null;
  body: string;
  sent_at: string | null;
  received_at: string;
  status: string;
  attempts: number;
  error: string | null;
  listings_found: number;
  listings_new: number;
  processed_at: string | null;
};

export type IngestionStatus = {
  groups_active: number;
  groups_total: number;
  pending: number;
  processing: number;
  // Claims whose worker is not coming back — distinct from `processing`,
  // which includes batches legitimately in flight.
  stalled: number;
  failed_last_24h: number;
  messages_last_24h: number;
  listings_last_24h: number;
  properties_from_whatsapp: number;
  duplicates_merged: number;
  needs_review: number;
  last_message_at: string | null;
  last_processed_at: string | null;
  extraction_configured: boolean;
  // Configured and running are separate failures with the same symptom — a
  // queue that never drains — and different fixes.
  extractor_running: boolean;
  extractor_seen_at: string | null;
  extractor_note: string | null;
};

export const INGEST_STATUS_LABELS: Record<string, string> = {
  pending: "Queued",
  processing: "Extracting",
  extracted: "Listing found",
  duplicate: "Repost — merged",
  not_listing: "Not inventory",
  failed: "Failed",
};

export type Showing = {
  contact_id: number;
  contact_name: string | null;
  property_id: number;
  property_title: string | null;
  property_location: string | null;
  shown_by_agent_id: number | null;
  shown_by_name: string | null;
  interest_level: string | null;
  shown_at: string;
};

export type CallLog = {
  id: number;
  contact_id: number | null;
  contact_name: string | null;
  caller_id: number;
  caller_name: string | null;
  outcome: string;
  temperature: string | null;
  notes: string | null;
  flagged_for_owner: boolean | null;
  follow_up_at: string | null;
  created_at: string;
};

export type Activity = {
  id: number;
  contact_id: number | null;
  contact_name: string | null;
  property_id: number | null;
  property_title: string | null;
  user_id: number | null;
  user_name: string | null;
  type: string;
  body: string | null;
  occurred_at: string;
};

export type FeedItem = {
  kind: "call" | "activity" | "showing";
  occurred_at: string;
  user_id: number | null;
  user_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  property_id: number | null;
  property_title: string | null;
  title: string;
  detail: string | null;
  tone: "neutral" | "positive" | "warning" | "signal";
  outcome: string | null;
  temperature: string | null;
  flagged: boolean;
};

/** The only client data a call queue carries — see schemas.QueueContact. */
export type QueueContact = {
  id: number;
  first_name: string;
  last_name: string | null;
  phone: string | null;
};

export type StaffPerformance = {
  user: User;
  calls: number;
  calls_by_outcome: Record<string, number>;
  connected: number;
  /** Fraction, or null when they have made no calls — which is not 0%. */
  connect_rate: number | null;
  showings: number;
  escalations: number;
  leads_assigned: number;
  leads_by_stage: Record<string, number>;
  closed: number;
  conversion_rate: number | null;
  tasks_open: number;
  tasks_overdue: number;
  /** Median hours from lead created to their first call on it. */
  median_response_hours: number | null;
  last_active_at: string | null;
};

export type TeamPerformance = {
  days: number;
  since: string;
  staff: StaffPerformance[];
  total_calls: number;
  total_showings: number;
  total_closed: number;
};

export type QueueItem = {
  contact: QueueContact;
  /** Why this lead surfaced now. Operational, not client data. */
  reason: string;
  priority: number;
  due_at: string | null;
};

export type Task = {
  id: number;
  contact_id: number | null;
  contact_name: string | null;
  assigned_to: number;
  assigned_to_name: string | null;
  title: string;
  due_at: string | null;
  status: string;
  source_call_log_id: number | null;
  priority: ReminderPriority;
  notified_at: string | null;
  created_at: string;
  completed_at: string | null;
};

export type ReminderPriority = "low" | "normal" | "high";

export const REMINDER_PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
] as const;

export type AuditEntry = {
  id: number;
  user_id: number;
  user_name: string | null;
  action: string;
  resource_type: string;
  resource_id: number | null;
  detail: Record<string, unknown> | null;
  occurred_at: string;
};

export type Paged<T> = {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
};

export type ApiError = {
  error: { code: string; message: string };
  candidates?: DuplicateCandidate[];
};

export type DuplicateCandidate = {
  id: number;
  name: string;
  phone_last4: string | null;
  match: "phone_exact" | "name_fuzzy";
  score: number;
  owner_name: string | null;
  stage: string | null;
};

export const CALL_OUTCOMES = [
  // Ordered by how often a cold caller actually picks them, not alphabetically
  // — DESIGN_RULES.md asks the common cases to surface first.
  { value: "connected", label: "Connected" },
  { value: "not_reachable", label: "Not Reachable" },
  { value: "interested", label: "Interested" },
  { value: "callback_requested", label: "Callback Requested" },
  { value: "not_interested", label: "Not Interested" },
  { value: "wrong_number", label: "Wrong Number" },
] as const;

export const TEMPERATURES = [
  { value: "hot", label: "Hot" },
  { value: "warm", label: "Warm" },
  { value: "cold", label: "Cold" },
] as const;

export const STAGES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "site_visit_scheduled", label: "Visit Scheduled" },
  { value: "visited", label: "Visited" },
  { value: "negotiating", label: "Negotiating" },
  { value: "closed", label: "Closed" },
  { value: "lost", label: "Lost" },
] as const;

export const INTEREST_LEVELS = [
  { value: "inquired", label: "Inquired" },
  { value: "site_visit_scheduled", label: "Visit Scheduled" },
  { value: "site_visit_done", label: "Visit Done" },
  { value: "negotiating", label: "Negotiating" },
] as const;

export type ImportRowPreview = {
  row_number: number;
  name: string;
  phone: string;
  email: string | null;
  location: string | null;
  status: "new" | "duplicate" | "invalid";
  detail: string | null;
};

export type ImportPreview = {
  filename: string;
  sheet_name: string | null;
  header_row: number | null;
  /** field -> the spreadsheet column it was read from. */
  detected_columns: Record<string, string>;
  total_rows: number;
  importable: number;
  duplicates: number;
  invalid: number;
  warnings: string[];
  sample: ImportRowPreview[];
};

export type ImportAssignment = {
  user_id: number;
  name: string;
  assigned: number;
};

export type ImportResult = {
  batch_id: number;
  batch_name: string;
  imported: number;
  duplicates: number;
  invalid: number;
  assignments: ImportAssignment[];
};

/**
 * One uploaded calling list, with how it is actually doing.
 *
 * Rates are `null` rather than 0 when their denominator is empty — a list
 * uploaded this morning and a list that was worked hard and produced nothing
 * both read "0%" otherwise, and they call for opposite decisions.
 */
export type BatchPerformance = {
  id: number;
  name: string;
  source_filename: string | null;
  uploaded_by: string | null;
  created_at: string;
  archived_at: string | null;

  /** The file as delivered, before dedup — how clean the source was. */
  total_rows: number;
  duplicate_rows: number;
  invalid_rows: number;

  size: number;
  called: number;
  uncalled: number;
  reached: number;
  leads: number;
  showings: number;
  closed: number;

  contact_rate: number | null;
  reach_rate: number | null;
  conversion_rate: number | null;

  assigned_to: string[];
  last_activity_at: string | null;
};


/** Gateway connection state, for the pairing screen. */
export type WhatsAppSession = {
  state: "disconnected" | "connecting" | "qr" | "connected" | "logged_out";
  /** The raw pairing payload. Withheld once rotated or if the gateway is stale. */
  qr: string | null;
  qr_expires_at: string | null;
  jid: string | null;
  display_name: string | null;
  last_error: string | null;
  updated_at: string;
  /** The gateway has not reported recently enough to be believed. */
  stale: boolean;
  watched_groups: number;
  /** Connect has been pressed and the gateway has not picked it up yet. */
  pair_pending: boolean;
  pair_requested_at: string | null;
  /** How many groups the linked account is in, as last read off WhatsApp. */
  directory_count: number;
  directory_synced_at: string | null;
};

/**
 * One row in the group picker: a group the linked account belongs to, and
 * whether the firm is reading it.
 *
 * `watched` and `group_id` are separate on purpose — an unwatched group has no
 * row in whatsapp_groups yet, so there is no id to switch off.
 */
export type WhatsAppGroupCandidate = {
  group_jid: string;
  name: string;
  participants: number;
  last_seen_at: string;
  watched: boolean;
  group_id: number | null;
  is_active: boolean | null;
};

/* ----------------------------------------------------------- Meta Ads */

export type MetaAdsState = "connected" | "disconnected" | "reauth_required";

/** The caller's own Meta connection. The token itself never leaves the API. */
export type MetaAdsStatus = {
  configured: boolean;
  state: MetaAdsState;
  meta_user_name: string | null;
  ad_account_id: string | null;
  ad_account_name: string | null;
  currency: string | null;
  token_expires_at: string | null;
  missing_scopes: string[];
  last_error: string | null;
  can_manage: boolean;
  page_id: string | null;
  page_name: string | null;
  instagram_username: string | null;
  leads_live: boolean;
  webhook_configured: boolean;
};

export type MetaPage = {
  id: string;
  name: string;
  instagram_id: string | null;
  instagram_username: string | null;
};

export type MetaLeadForm = {
  id: string;
  name: string;
  status: string | null;
  leads_count: number | null;
};

export type MetaLeadRecord = {
  id: number;
  campaign_name: string | null;
  ad_name: string | null;
  status: "pending" | "created" | "linked" | "failed";
  contact_id: number | null;
  error: string | null;
  received_at: string;
};

export type MetaCampaignLeadRow = {
  campaign_id: string;
  campaign_name: string;
  spend: number;
  meta_leads: number;
  crm_leads: number;
  contacted: number;
  qualified: number;
  visited: number;
  closed: number;
  cost_per_lead: number | null;
  cost_per_qualified: number | null;
  cost_per_visit: number | null;
};

export type MetaLeadPerformance = {
  date_preset: string;
  currency: string | null;
  rows: MetaCampaignLeadRow[];
  totals: MetaCampaignLeadRow;
  failed_leads: number;
};

export type MetaReel = {
  media_id: string;
  caption: string;
  permalink: string | null;
  thumbnail_url: string | null;
  posted_at: string | null;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saved: number;
  engagement_rate: number;
  score: number | null;
  rank: number;
  verdict: "strong" | "decent" | "weak" | "not_enough_data" | "skip";
  reasons: string[];
  matched_areas: { area: string; leads: number; listings: number }[];
  campaign: {
    name: string;
    objective: string;
    daily_budget: number;
    currency: string | null;
    cities: string[];
    age_min: number;
    age_max: number;
  } | null;
};

export type MetaReelSuggestions = {
  instagram_username: string | null;
  currency: string | null;
  reels: MetaReel[];
};

export type MetaAdAccount = {
  id: string;
  name: string;
  currency: string | null;
  account_status: number | null;
};

/** Budgets are in major currency units (rupees), as decimal strings. */
export type MetaCampaign = {
  id: string;
  name: string;
  status: string;
  effective_status: string;
  objective: string | null;
  daily_budget: string | null;
  lifetime_budget: string | null;
  budget_remaining: string | null;
  start_time: string | null;
  stop_time: string | null;
};

export type MetaCampaignList = {
  campaigns: MetaCampaign[];
  currency: string | null;
  via: string;
};

export type MetaInsightRow = {
  campaign_id: string;
  campaign_name: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cpm: number;
  leads: number;
};

export type MetaInsights = {
  date_preset: string;
  currency: string | null;
  rows: MetaInsightRow[];
  totals: MetaInsightRow;
  via: string;
};

/* ---------------------------------------------------------------- Voice */

export type VoiceIntent = "add_lead" | "add_inventory" | "set_reminder" | "log_follow_up";

/** An AI draft. Never saved by itself -- the person edits and confirms it. */
export type VoiceDraft = {
  transcript: string;
  intent: VoiceIntent | "unknown";
  lead: {
    first_name: string;
    last_name: string | null;
    phone: string | null;
    budget_min: number | null;
    budget_max: number | null;
    preferred_locations: string[];
    property_type_interest: string | null;
    listing_type_interest: string | null;
    bhk: number | null;
    remarks: string | null;
  } | null;
  property: {
    title: string | null;
    location: string;
    building: string | null;
    property_type: string | null;
    listing_type: string | null;
    price: number | null;
    bhk: number | null;
    area_sqft: number | null;
    furnishing: string | null;
  } | null;
  reminder: { title: string; due_at: string | null; contact_name: string | null } | null;
  follow_up: { contact_name: string | null; note: string } | null;
};

export type CallRecordingDraft = {
  transcript: string;
  summary: string;
  outcome: (typeof CALL_OUTCOMES)[number]["value"];
  temperature: (typeof TEMPERATURES)[number]["value"] | null;
  follow_up_at: string | null;
  follow_up_note: string | null;
};

export type ReviewRow = {
  contact_id: number;
  name: string;
  phone: string | null;
  assigned_to: string[];
  calls: number;
  outcome: string | null;
  temperature: string | null;
  remark: string | null;
  last_called_at: string | null;
  last_caller: string | null;
};

export type CallerReview = Paged<ReviewRow> & {
  callers: { id: number; name: string }[];
};
