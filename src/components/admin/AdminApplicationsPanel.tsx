"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Loader2,
  Mail,
  MapPin,
  Pause,
  Phone,
  RefreshCw,
  Search,
  Shield,
  User,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useTranslation } from "@/hooks/use-translation";

type ApplicationStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "rejected"
  | "deferred";

interface ApplicationEducationRow {
  id: string;
  education_type: string;
  institution_name: string | null;
  degree_title: string | null;
  completion_year: number | null;
  details: string | null;
}

interface ApplicationRecord {
  id: string;
  application_number: string;
  user_id: string;
  applicant_type: "student" | "teacher";
  full_name: string;
  email: string;
  phone: string;
  country_code: string | null;
  country: string;
  city: string | null;
  full_address?: string | null;
  age: number | null;
  preferred_language: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_relation: string | null;
  course_id: string | null;
  course_slug: string | null;
  course_title_snapshot: string | null;
  preferred_timing: string | null;
  qualification: string | null;
  experience_years: string | null;
  specialization: string | null;
  languages_known: string[] | null;
  photo_path: string | null;
  cv_path: string | null;
  certificate_paths: string[] | null;
  message: string | null;
  status: ApplicationStatus;
  is_flagged: boolean;
  flag_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  education?: ApplicationEducationRow[];
}

interface SignedFileState {
  key: string;
  kind: "photo" | "cv" | "certificate";
  url: string;
  expiresInSeconds: number;
}

interface AdminApplicationsPanelProps {
  title?: string;
  subtitle?: string;
  initialStatus?: "all" | ApplicationStatus;
  initialType?: "all" | "student" | "teacher";
}

const STATUS_META: Record<
  ApplicationStatus,
  { label: string; badgeClass: string; icon: typeof Clock }
> = {
  pending: {
    label: "Pending",
    badgeClass:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
    icon: Clock,
  },
  under_review: {
    label: "Under Review",
    badgeClass:
      "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800",
    icon: Eye,
  },
  approved: {
    label: "Approved",
    badgeClass:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    icon: CheckCircle,
  },
  rejected: {
    label: "Rejected",
    badgeClass:
      "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
    icon: UserX,
  },
  deferred: {
    label: "Deferred",
    badgeClass:
      "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800",
    icon: Pause,
  },
};

function StatusBadge({ status }: { status: ApplicationStatus }) {
  const meta = STATUS_META[status] || STATUS_META.pending;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
    >
      <Icon className="w-3.5 h-3.5" />
      {meta.label}
    </span>
  );
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function getAccessToken(): Promise<string | null> {
  try {
    const {
      data: { session },
    } = await supabaseBrowser.auth.getSession();
    return session?.access_token ?? null;
  } catch {
    return null;
  }
}

export function AdminApplicationsPanel({
  title = "Admission Applications",
  subtitle = "Search, review private documents, and approve or reject student and teacher applications.",
  initialStatus = "all",
  initialType = "all",
}: AdminApplicationsPanelProps) {
  const { isRTL } = useTranslation();

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 20;

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ApplicationStatus>(
    initialStatus
  );
  const [typeFilter, setTypeFilter] = useState<"all" | "student" | "teacher">(
    initialType
  );

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [selected, setSelected] = useState<ApplicationRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [signedFiles, setSignedFiles] = useState<Record<string, SignedFileState>>(
    {}
  );
  const [loadingFileKey, setLoadingFileKey] = useState<string | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToastMsg({ type, text });
    window.setTimeout(() => {
      setToastMsg((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setApplications([]);
        setTotal(0);
        setTotalPages(1);
        setErrorMsg(
          "Please sign in with an administrator Supabase account to review applications."
        );
        return;
      }

      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (searchQuery) params.set("search", searchQuery);

      const res = await fetch(`/api/admin/applications/?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 503) {
          setErrorMsg(
            "Supabase is not configured yet. Add the required environment variables to connect live applications."
          );
        } else if (res.status === 401 || res.status === 403) {
          setErrorMsg(
            data.error ||
              "Administrator access is required to view admission applications."
          );
        } else {
          setErrorMsg(data.error || "Failed to load applications.");
        }
        setApplications([]);
        setTotal(0);
        setTotalPages(1);
        return;
      }

      setApplications(Array.isArray(data.applications) ? data.applications : []);
      setTotal(Number(data.total || 0));
      setTotalPages(Math.max(1, Number(data.totalPages || 1)));
    } catch {
      setErrorMsg("Unable to reach the server. Please try again.");
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, typeFilter, searchQuery]);

  useEffect(() => {
    void fetchApplications();
  }, [fetchApplications]);

  const openDetailModal = async (app: ApplicationRecord) => {
    setSelected(app);
    setAdminNotes(app.admin_notes || "");
    setSignedFiles({});
    setDetailLoading(true);
    try {
      const token = await getAccessToken();
      if (!token) return;
      const res = await fetch(`/api/admin/applications/${app.id}/`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.application) {
          setSelected(data.application);
          setAdminNotes(data.application.admin_notes || "");
        }
      }
    } catch {
      // Keep summary record open if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetailModal = () => {
    setSelected(null);
    setAdminNotes("");
    setSignedFiles({});
  };

  const handleLoadSignedFile = async (
    applicationId: string,
    kind: "photo" | "cv" | "certificate",
    path: string,
    key: string
  ) => {
    setLoadingFileKey(key);
    try {
      const token = await getAccessToken();
      if (!token) {
        showToast("error", "Your session expired. Please sign in again.");
        return;
      }
      const params = new URLSearchParams({ kind, path });
      const res = await fetch(
        `/api/admin/applications/${applicationId}/file-url/?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        showToast("error", data.error || "Could not load private file link.");
        return;
      }
      setSignedFiles((prev) => ({
        ...prev,
        [key]: {
          key,
          kind,
          url: data.url,
          expiresInSeconds: Number(data.expiresInSeconds || 120),
        },
      }));
    } catch {
      showToast("error", "Failed to generate temporary file link.");
    } finally {
      setLoadingFileKey(null);
    }
  };

  const handleStatusUpdate = async (
    applicationId: string,
    newStatus: ApplicationStatus
  ) => {
    setUpdatingStatus(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        showToast("error", "Your session expired. Please sign in again.");
        return;
      }
      const res = await fetch(`/api/admin/applications/${applicationId}/`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: newStatus,
          adminNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("error", data.error || "Failed to update application.");
        return;
      }

      const updatedRow = data.application as Partial<ApplicationRecord> | undefined;
      setApplications((prev) =>
        prev.map((item) =>
          item.id === applicationId
            ? {
                ...item,
                status: newStatus,
                admin_notes:
                  updatedRow?.admin_notes ?? (adminNotes.trim() || null),
                reviewed_at: updatedRow?.reviewed_at ?? new Date().toISOString(),
              }
            : item
        )
      );
      setSelected((prev) =>
        prev && prev.id === applicationId
          ? {
              ...prev,
              status: newStatus,
              admin_notes:
                updatedRow?.admin_notes ?? (adminNotes.trim() || null),
              reviewed_at: updatedRow?.reviewed_at ?? new Date().toISOString(),
            }
          : prev
      );

      showToast(
        "success",
        `Application marked as ${STATUS_META[newStatus].label}.`
      );
    } catch {
      showToast("error", "Network error while updating application status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const pageStats = {
    pending: applications.filter((a) => a.status === "pending").length,
    underReview: applications.filter((a) => a.status === "under_review").length,
    approved: applications.filter((a) => a.status === "approved").length,
    rejected: applications.filter((a) => a.status === "rejected").length,
  };

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {title}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void fetchApplications()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--border)] bg-card text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--background-green)] transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Inline Toast */}
      {toastMsg && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
            toastMsg.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-200"
              : "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/30 dark:border-red-800 dark:text-red-200"
          }`}
        >
          <span>{toastMsg.text}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="p-1 rounded hover:bg-black/5"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: "Total Matching",
            value: total,
            color: "text-[var(--primary)]",
          },
          {
            label: "Pending (Page)",
            value: pageStats.pending,
            color: "text-amber-600",
          },
          {
            label: "Under Review (Page)",
            value: pageStats.underReview,
            color: "text-sky-600",
          },
          {
            label: "Approved (Page)",
            value: pageStats.approved,
            color: "text-emerald-600",
          },
          {
            label: "Rejected (Page)",
            value: pageStats.rejected,
            color: "text-red-600",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-card rounded-xl border border-[var(--border)] p-4"
          >
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {card.label}
            </p>
            <p className={`text-2xl font-bold mt-1 ${card.color}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-card rounded-xl border border-[var(--border)] p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className={`w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 ${
                isRTL ? "right-3.5" : "left-3.5"
              }`}
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, email, phone, or application #..."
              className={`w-full py-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)] ${
                isRTL ? "pr-10 pl-4" : "pl-10 pr-4"
              }`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value as "all" | ApplicationStatus);
            }}
            aria-label="Filter by status"
            className="px-3.5 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="under_review">Under Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="deferred">Deferred</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => {
              setPage(1);
              setTypeFilter(e.target.value as "all" | "student" | "teacher");
            }}
            aria-label="Filter by applicant type"
            className="px-3.5 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="all">All Applicants</option>
            <option value="student">Students</option>
            <option value="teacher">Teachers</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-200 text-sm">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to load applications</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Applications Table */}
      <div className="bg-card rounded-xl border border-[var(--border)] overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-[var(--primary)] mx-auto mb-3" />
            <p className="text-sm text-[var(--text-muted)]">
              Loading applications...
            </p>
          </div>
        ) : applications.length === 0 ? (
          <div className="p-12 text-center">
            <User className="w-10 h-10 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
            <p className="text-base font-semibold text-[var(--text-primary)]">
              No applications found
            </p>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              {errorMsg
                ? "Resolve the notice above and click Refresh."
                : "Try adjusting your search or filter selections."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--background-green)] border-b border-[var(--border)]">
                  <tr>
                    <th className="px-4 py-3 text-start font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Application
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Type
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Program / Role
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Submitted
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Status
                    </th>
                    <th className="px-4 py-3 text-end font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {applications.map((app) => (
                    <tr
                      key={app.id}
                      className="hover:bg-[var(--background-green)]/60 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {app.full_name}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {app.email}
                          </p>
                          <p className="text-xs font-mono text-[var(--primary)] mt-0.5">
                            {app.application_number}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            app.applicant_type === "student"
                              ? "bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                          }`}
                        >
                          {app.applicant_type === "student" ? (
                            <BookOpen className="w-3.5 h-3.5" />
                          ) : (
                            <GraduationCap className="w-3.5 h-3.5" />
                          )}
                          {app.applicant_type === "student"
                            ? "Student"
                            : "Teacher"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-[var(--text-primary)]">
                          {app.applicant_type === "student"
                            ? app.course_title_snapshot || app.course_slug || "—"
                            : app.specialization || app.qualification || "—"}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {app.country}
                          {app.city ? `, ${app.city}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap">
                        {formatDateTime(app.created_at)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={app.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openDetailModal(app)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/10 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Review
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[var(--border)]">
                <p className="text-xs text-[var(--text-muted)]">
                  Page {page} of {totalPages} ({total} total)
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--background-green)] disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    {isRTL ? (
                      <ChevronRight className="w-4 h-4" />
                    ) : (
                      <ChevronLeft className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--background-green)] disabled:opacity-40"
                    aria-label="Next page"
                  >
                    {isRTL ? (
                      <ChevronLeft className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Review Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4"
          onClick={closeDetailModal}
          role="dialog"
          aria-modal="true"
          aria-label="Application review"
        >
          <div
            className="bg-[var(--background)] rounded-2xl border border-[var(--border)] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 p-5 border-b border-[var(--border)]">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl font-bold text-[var(--text-primary)]">
                    {selected.full_name}
                  </h2>
                  <StatusBadge status={selected.status} />
                </div>
                <p className="text-xs font-mono text-[var(--primary)] mt-1">
                  {selected.application_number} ·{" "}
                  {selected.applicant_type === "student"
                    ? "Student Application"
                    : "Teacher Application"}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                className="p-2 rounded-lg hover:bg-[var(--background-green)] text-[var(--text-muted)]"
                aria-label="Close review modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {detailLoading && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Loading full application details...
                </div>
              )}

              {/* Contact & Personal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InfoItem icon={Mail} label="Email" value={selected.email} />
                <InfoItem icon={Phone} label="Phone" value={selected.phone} />
                <InfoItem
                  icon={MapPin}
                  label="Location"
                  value={[selected.city, selected.country]
                    .filter(Boolean)
                    .join(", ")}
                />
                <InfoItem
                  icon={Calendar}
                  label="Submitted"
                  value={formatDateTime(selected.created_at)}
                />
                {selected.applicant_type === "student" && selected.age !== null && (
                  <InfoItem
                    icon={User}
                    label="Age"
                    value={`${selected.age} years`}
                  />
                )}
                {selected.full_address && (
                  <InfoItem
                    icon={MapPin}
                    label="Address"
                    value={selected.full_address}
                  />
                )}
              </div>

              {/* Guardian */}
              {(selected.guardian_name || selected.guardian_phone) && (
                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-900/20 dark:border-amber-800 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    <Shield className="w-4 h-4" />
                    Parent / Guardian Contact
                  </div>
                  <p className="text-sm text-[var(--text-primary)]">
                    <strong>{selected.guardian_name || "—"}</strong>
                    {selected.guardian_relation
                      ? ` (${selected.guardian_relation})`
                      : ""}{" "}
                    · {selected.guardian_phone || "—"}
                  </p>
                </div>
              )}

              {/* Program or Teacher Info */}
              <div className="p-4 rounded-xl border border-[var(--border)] bg-card space-y-3">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {selected.applicant_type === "student"
                    ? "Selected Course & Timing"
                    : "Teaching Qualifications"}
                </h3>
                {selected.applicant_type === "student" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">Course</p>
                      <p className="font-medium text-[var(--text-primary)]">
                        {selected.course_title_snapshot ||
                          selected.course_slug ||
                          "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Preferred Timing
                      </p>
                      <p className="font-medium text-[var(--text-primary)]">
                        {selected.preferred_timing || "—"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Qualification
                      </p>
                      <p className="font-medium text-[var(--text-primary)]">
                        {selected.qualification || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Experience
                      </p>
                      <p className="font-medium text-[var(--text-primary)]">
                        {selected.experience_years || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Specialization
                      </p>
                      <p className="font-medium text-[var(--text-primary)]">
                        {selected.specialization || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Languages
                      </p>
                      <p className="font-medium text-[var(--text-primary)]">
                        {Array.isArray(selected.languages_known) &&
                        selected.languages_known.length > 0
                          ? selected.languages_known.join(", ")
                          : "—"}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Education History */}
              {selected.education && selected.education.length > 0 && (
                <div className="p-4 rounded-xl border border-[var(--border)] bg-card space-y-2.5">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    Previous Education
                  </h3>
                  <div className="space-y-2">
                    {selected.education.map((edu) => (
                      <div
                        key={edu.id}
                        className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
                      >
                        <p className="font-semibold text-[var(--text-primary)]">
                          {edu.institution_name || edu.degree_title || edu.education_type}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {[
                            edu.education_type,
                            edu.degree_title,
                            edu.completion_year,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {edu.details && (
                          <p className="text-xs text-[var(--text-secondary)] mt-1">
                            {edu.details}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Private Documents (short-lived signed URLs) */}
              {(selected.photo_path ||
                selected.cv_path ||
                (selected.certificate_paths &&
                  selected.certificate_paths.length > 0)) && (
                <div className="p-4 rounded-xl border border-[var(--border)] bg-card space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Uploaded Documents (Private Storage)
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Temporary signed links expire after 2 minutes.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selected.photo_path && (
                      <FileButton
                        label="View Photo"
                        icon={ImageIcon}
                        loading={loadingFileKey === "photo"}
                        onClick={() =>
                          void handleLoadSignedFile(
                            selected.id,
                            "photo",
                            selected.photo_path as string,
                            "photo"
                          )
                        }
                      />
                    )}
                    {selected.cv_path && (
                      <FileButton
                        label="View CV"
                        icon={FileText}
                        loading={loadingFileKey === "cv"}
                        onClick={() =>
                          void handleLoadSignedFile(
                            selected.id,
                            "cv",
                            selected.cv_path as string,
                            "cv"
                          )
                        }
                      />
                    )}
                    {(selected.certificate_paths || []).map((certPath, idx) => (
                      <FileButton
                        key={certPath}
                        label={`Certificate ${idx + 1}`}
                        icon={FileText}
                        loading={loadingFileKey === `cert-${idx}`}
                        onClick={() =>
                          void handleLoadSignedFile(
                            selected.id,
                            "certificate",
                            certPath,
                            `cert-${idx}`
                          )
                        }
                      />
                    ))}
                  </div>

                  {Object.values(signedFiles).length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                      {Object.values(signedFiles).map((item) => (
                        <div
                          key={item.key}
                          className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] flex flex-col gap-2"
                        >
                          {item.kind === "photo" && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.url}
                              alt="Applicant photo"
                              className="w-28 h-28 object-cover rounded-lg border border-[var(--border)]"
                            />
                          )}
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)] hover:underline w-fit"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open {item.kind} (expires in {item.expiresInSeconds}s)
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Applicant Message */}
              {selected.message && (
                <div className="p-4 rounded-xl border border-[var(--border)] bg-card">
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Applicant Message
                  </p>
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">
                    {selected.message}
                  </p>
                </div>
              )}

              {/* Admin Notes */}
              <div>
                <label
                  htmlFor="admin-review-notes"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  Admin Review Notes (internal)
                </label>
                <textarea
                  id="admin-review-notes"
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Add notes about verification, interview, or decision..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
                {selected.reviewed_at && (
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Last reviewed: {formatDateTime(selected.reviewed_at)}
                  </p>
                )}
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 border-t border-[var(--border)] bg-card flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() =>
                  void handleStatusUpdate(selected.id, "under_review")
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-300 text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-900/20 text-xs font-semibold hover:bg-sky-100 disabled:opacity-50"
              >
                <Eye className="w-3.5 h-3.5" />
                Under Review
              </button>
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => void handleStatusUpdate(selected.id, "deferred")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-300 text-indigo-800 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/20 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50"
              >
                <Pause className="w-3.5 h-3.5" />
                Defer
              </button>
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => void handleStatusUpdate(selected.id, "rejected")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <UserX className="w-3.5 h-3.5" />
                Reject
              </button>
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => void handleStatusUpdate(selected.id, "approved")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {updatingStatus ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5" />
                )}
                Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-card border border-[var(--border)]">
      <Icon className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
      <div className="min-w-0">
        <p className="text-xs text-[var(--text-muted)]">{label}</p>
        <p className="text-sm font-medium text-[var(--text-primary)] break-words">
          {value || "—"}
        </p>
      </div>
    </div>
  );
}

function FileButton({
  label,
  icon: Icon,
  loading,
  onClick,
}: {
  label: string;
  icon: typeof FileText;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/10 transition-colors disabled:opacity-60"
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <Icon className="w-3.5 h-3.5" />
      )}
      {label}
    </button>
  );
}
