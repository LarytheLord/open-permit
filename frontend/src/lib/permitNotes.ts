// Shared helpers for reading permit records on the main page and the tracker view.

export interface ParsedPermitNotes {
  headline?: string;
  summary?: string;
  sourceKey?: string;
  sourceName?: string;
  sourceUrl?: string;
  externalId?: string;
  reference?: string;
  publishedAt?: string;
  consultationDeadline?: string;
  plainNotes?: string;
}

export interface PermitLike {
  project_title: string;
  country: string;
  notes: string;
  [key: string]: any;
}

const ORIGINAL_PAYLOAD_MARKER = "Original Payload JSON:";

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeInlineText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function getSourceUrlFromNotes(notes?: string) {
  const match = String(notes || "").match(/Source URL:\s*(https?:\/\/\S+)/i);
  return match ? match[1].trim() : "";
}

export function parseDateForDisplay(value?: string) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString();
}

export function parsePermitNotes(permit: PermitLike | null): ParsedPermitNotes {
  if (!permit) return {};
  const rawNotes = String(permit.notes || "").trim();
  if (!rawNotes) return {};

  const markerIndex = rawNotes.indexOf(ORIGINAL_PAYLOAD_MARKER);
  const noteBody =
    markerIndex >= 0 ? rawNotes.slice(0, markerIndex).trim() : rawNotes;
  const payloadText =
    markerIndex >= 0
      ? rawNotes.slice(markerIndex + ORIGINAL_PAYLOAD_MARKER.length).trim()
      : "";

  const labels = [
    "Source Key",
    "Source Name",
    "Source URL",
    "External ID",
    "Published at",
    "Consultation deadline",
    "Summary",
    "Reference",
  ];

  const normalizedNoteBody = noteBody.replace(
    /\s+[|/]\s*(?=(Source Key|Source Name|Source URL|External ID|Published at|Consultation deadline|Summary|Reference):)/gi,
    "\n",
  );

  const extractLabel = (label: string) => {
    const otherLabels = labels
      .filter((item) => item !== label)
      .map((item) => escapeRegExp(item))
      .join("|");
    const pattern = new RegExp(
      `${escapeRegExp(label)}:\\s*([\\s\\S]*?)(?=\\s*(?:${otherLabels}):|$)`,
      "i",
    );
    const match = normalizedNoteBody.match(pattern);
    return match ? normalizeInlineText(match[1]) : "";
  };

  const sourceKey = extractLabel("Source Key");
  const sourceName = extractLabel("Source Name");
  const sourceUrl = extractLabel("Source URL") || permit.source_url || getSourceUrlFromNotes(rawNotes);
  const externalId = extractLabel("External ID") || permit.external_id || "";
  const publishedAt = extractLabel("Published at") || permit.published_at || "";
  const consultationDeadline =
    extractLabel("Consultation deadline") || permit.consultation_deadline || "";
  const summary = extractLabel("Summary");
  const reference = extractLabel("Reference");

  const plainNotes = normalizeInlineText(
    normalizedNoteBody
      .replace(/\bSource Key:\s*[\s\S]*$/i, "")
      .replace(/\bSource Name:\s*[\s\S]*$/i, "")
      .replace(/\bSource URL:\s*[\s\S]*$/i, "")
      .replace(/\bExternal ID:\s*[\s\S]*$/i, "")
      .replace(/\bPublished at:\s*[\s\S]*$/i, "")
      .replace(/\bConsultation deadline:\s*[\s\S]*$/i, "")
      .replace(/\bSummary:\s*[\s\S]*$/i, "")
      .replace(/\bReference:\s*[\s\S]*$/i, "")
      .replace(/\bOriginal Payload JSON:\s*[\s\S]*$/i, "")
      .replace(/^\s*Official pending permit record \(trusted source\)\.?\s*/i, ""),
  );

  const headline = noteBody.split("\n").map((line) => line.trim()).find(Boolean) || "";

  return {
    headline,
    summary: summary || undefined,
    sourceKey: sourceKey || undefined,
    sourceName: sourceName || undefined,
    sourceUrl: sourceUrl || undefined,
    externalId: externalId || undefined,
    reference: reference || undefined,
    publishedAt: publishedAt || undefined,
    consultationDeadline: consultationDeadline || undefined,
    plainNotes:
      (plainNotes && plainNotes !== payloadText ? plainNotes : "") || undefined,
  };
}


export const AMDALNET_URL = "https://amdalnet.kemenlh.go.id/#/";

// Amdalnet has no page per permit: its API links show no website. Users have to
// search the project title on the Amdalnet site, so say that instead of showing the API link.
export function isAmdalnetPermit(permit: PermitLike | null | undefined) {
  if (!permit) return false;
  const key = String(permit.source_key || permit.ingest_key || "");
  return key.startsWith("id_amdalnet") || String(permit.source_url || "").includes("amdalnet.kemenlh.go.id");
}
