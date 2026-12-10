"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, MapPin, Clock, ChevronDown } from "lucide-react";
import { PERMIT_COUNTRIES } from "../../lib/countries.mjs";
import {
  parsePermitNotes,
  parseDateForDisplay,
  isAmdalnetPermit,
  AMDALNET_URL,
  type PermitLike,
} from "../../lib/permitNotes";

// Simplified, permits-first view: no sign in, no letters, no other pages.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

interface Permit extends PermitLike {
  location: string;
  activity: string;
  status: string;
  permit_domain?: string;
  capacity?: string;
  decision_due_date?: string;
}

interface Stats {
  totalPermits: number;
  countriesCovered: number;
}

function titleCaseDomain(value: string) {
  return value
    .replace(/_/g, " ")
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function statusClass(status: string) {
  if (status === "Approved") return "badge-approved";
  if (status === "Pending") return "badge-pending";
  if (status === "Rejected") return "badge-rejected";
  if (status === "Withdrawn" || status === "Lapsed") return "badge-closed";
  return "badge-under-review";
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="text-gray-600 w-24 flex-shrink-0 text-xs uppercase tracking-wider">{label}</span>
      <span className="text-slate-700 min-w-0 break-words">{value}</span>
    </div>
  );
}

function PermitDetails({ permit }: { permit: Permit }) {
  const notes = parsePermitNotes(permit);
  return (
    <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 text-sm">
      <DetailRow label="Location" value={permit.location} />
      <DetailRow label="Country" value={permit.country} />
      <DetailRow label="Activity" value={permit.activity} />
      {permit.permit_domain && <DetailRow label="Permit Type" value={titleCaseDomain(String(permit.permit_domain))} />}
      {permit.capacity && <DetailRow label="Capacity" value={permit.capacity} />}
      {notes.reference && <DetailRow label="Reference" value={notes.reference} />}
      {notes.consultationDeadline && (
        <DetailRow label="Deadline" value={parseDateForDisplay(notes.consultationDeadline)} />
      )}
      {permit.decision_due_date && (
        <DetailRow label="Decision due" value={parseDateForDisplay(String(permit.decision_due_date))} />
      )}
      {notes.publishedAt && <DetailRow label="Published" value={parseDateForDisplay(notes.publishedAt)} />}
      {notes.sourceName && <DetailRow label="Source" value={notes.sourceName} />}
      {isAmdalnetPermit(permit) ? (
        <DetailRow
          label="Find it"
          value={
            <span>
              Search for &quot;{permit.project_title}&quot; on{" "}
              <a
                href={AMDALNET_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 hover:text-blue-800 underline underline-offset-2 break-all"
              >
                {AMDALNET_URL}
              </a>
            </span>
          }
        />
      ) : (
        notes.sourceUrl && (
          <DetailRow
            label="Source URL"
            value={
              <a
                href={notes.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 hover:text-blue-800 underline underline-offset-2 break-all"
              >
                {notes.sourceUrl}
              </a>
            }
          />
        )
      )}
      {notes.summary && <DetailRow label="Summary" value={notes.summary} />}
      {notes.plainNotes && <DetailRow label="Notes" value={notes.plainNotes} />}
    </div>
  );
}

export default function TrackerPage() {
  const [permits, setPermits] = useState<Permit[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [domain, setDomain] = useState("All");
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  // Allow /tracker?country=Indonesia to open already filtered.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("country");
    const match = PERMIT_COUNTRIES.find((c) => c.toLowerCase() === String(fromUrl || "").toLowerCase());
    setCountry(match || "All");
  }, []);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.totalPermits === "number") setStats(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (country === null) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (country !== "All") query.set("country", country);
    setLoading(true);
    setError(null);
    setOpenIndex(null);
    setDomain("All");
    fetch(`/api/permits?${query.toString()}`, { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("Could not load permits. Please try again.");
        const data = await r.json();
        if (controller.signal.aborted) return;
        setPermits(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load permits. Please try again.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [country]);

  const domains = useMemo(
    () => Array.from(new Set(permits.map((p) => String(p.permit_domain || "other").trim()))).sort(),
    [permits],
  );

  // An open card is tracked by position, so close it when the filters change the list.
  useEffect(() => {
    setOpenIndex(null);
  }, [searchTerm, domain]);

  const shown = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return permits.filter((p) => {
      const matchSearch =
        !needle ||
        String(p.project_title || "").toLowerCase().includes(needle) ||
        String(p.location || "").toLowerCase().includes(needle) ||
        String(p.activity || "").toLowerCase().includes(needle);
      const matchDomain = domain === "All" || String(p.permit_domain || "other") === domain;
      return matchSearch && matchDomain;
    });
  }, [permits, searchTerm, domain]);

  const selectClass =
    "bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500/30 text-slate-700";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="max-w-6xl mx-auto px-5 py-8 sm:py-12">
        <header className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Open Permit</h1>
          <p className="text-gray-600 mt-2 max-w-2xl">
            Open permit applications for farms and industrial developments, collected from public registers.
          </p>
          {stats && country === "All" && (
            <p className="text-sm text-gray-500 mt-2">
              {stats.totalPermits.toLocaleString()} permits across {stats.countriesCovered} countries
            </p>
          )}
        </header>

        <div className="flex flex-col md:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Search permits..."
              aria-label="Search permits"
              className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-emerald-500/30 placeholder:text-gray-500"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select
            className={selectClass}
            aria-label="Country"
            value={country ?? "All"}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="All">All Countries</option>
            {[...PERMIT_COUNTRIES].sort().map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className={selectClass}
            aria-label="Permit type"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
          >
            <option value="All">All Permit Types</option>
            {domains.map((d) => (
              <option key={d} value={d}>
                {titleCaseDomain(d)}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 py-24 text-gray-500 text-sm" role="status">
            <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            Loading permits...
          </div>
        ) : error ? (
          <p className="py-24 text-center text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : shown.length === 0 ? (
          <p className="py-24 text-center text-sm text-gray-500">No permits match these filters.</p>
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-4">
              Showing {shown.length} permits.{country === "All" ? " Pick a country to narrow the list." : ""}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              {shown.map((permit, idx) => {
                const open = openIndex === idx;
                return (
                  <div key={`${permit.id ?? ""}-${idx}`} className="glass-card p-5">
                    <button
                      type="button"
                      className="w-full text-left group"
                      aria-expanded={open}
                      onClick={() => setOpenIndex(open ? null : idx)}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${statusClass(permit.status)}`}
                        >
                          {permit.status}
                        </span>
                        <span className="text-gray-600 text-xs flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {permit.country}
                        </span>
                      </div>
                      <h2 className="text-base font-semibold mb-2 leading-snug">{permit.project_title}</h2>
                      <p className="text-gray-600 text-sm mb-4 line-clamp-2">{permit.activity}</p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-700 text-xs flex items-center gap-1.5 min-w-0">
                          <Clock className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">{permit.location}</span>
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-600 flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
                        />
                      </div>
                    </button>
                    {open && <PermitDetails permit={permit} />}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
