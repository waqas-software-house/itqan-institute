"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  BookOpen,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  GraduationCap,
  Loader2,
  Pause,
  RefreshCw,
  Search,
  User,
  UserX,
  X,
} from "lucide-react";
import { authFetch } from "@/lib/api-client";
import { useTranslation } from "@/hooks/use-translation";
import {
  RecordDetailsModal,
  type RecordDetailsData,
} from "./RecordDetailsModal";
import {
  NOT_PROVIDED,
  formatDateTime,
  type ClientEducationRecord,
} from "@/lib/admin-format";
import { emitDataChanged, useDataSyncListener } from "@/lib/data-sync";

type ApplicationStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "rejected"
  | "deferred";

interface ApplicationRecord {
  id: string;
  application_number: string;
  applied_at?: string;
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
  course_title?: string | null;
  course_title_snapshot: string | null;
  course_code?: string | null;
  course_level?: string | null;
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
  registration_date?: string | null;
  approval_date?: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  education?: ClientEducationRecord[];
  general_education?: ClientEducationRecord[];
  islamic_education?: ClientEducationRecord[];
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
      "bg-[#F7EED3] text-[#7A5E14] border-[#C9A84C]/35 dark:bg-[#C9A84C]/20 dark:text-[#F3E3AD] dark:border-[#C9A84C]/35",
    icon: Pause,
  },
};

const SORT_OPTIONS = [
  { value: "created_at:desc", label: "Applied Date (Newest)" },
  { value: "created_at:asc", label: "Applied Date (Oldest)" },
  { value: "full_name:asc", label: "Name (A–Z)" },
  { value: "full_name:desc", label: "Name (Z–A)" },
  { value: "status:asc", label: "Status" },
  { value: "application_number:asc", label: "Admission #" },
  { value: "reviewed_at:desc", label: "Recently Reviewed" },
];

function StatusPill({ status }: { status: ApplicationStatus }) {
  const meta = STATUS_META[status] || STATUS_META.pending;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${meta.badgeClass}`}
    >
      <Icon className="w-3.5 h-3.5" />
      {meta.label}
    </span>
  );
}

function mapApplicationToDetails(app: ApplicationRecord): RecordDetailsData {
  const allEducation = app.education || [];
  const generalEducation =
    app.general_education && app.general_education.length > 0
      ? app.general_education
      : allEducation.filter(
          (e) => String(e.education_type || "").toLowerCase() !== "islamic"
        );
  const islamicEducation =
    app.islamic_education && app.islamic_education.length > 0
      ? app.islamic_education
      : allEducation.filter(
          (e) => String(e.education_type || "").toLowerCase() === "islamic"
        );

  return {
    recordKind: "application",
    applicantType: app.applicant_type,
    recordId: app.id,
    applicationId: app.id,
    fullName: app.full_name,
    email: app.email || null,
    accountStatus: null,
    applicationStatus: app.status,
    admissionNumber: app.application_number || null,
    isFlagged: app.is_flagged,
    flagReason: app.flag_reason,
    appliedAt: app.applied_at || app.created_at || null,
    registrationDate: app.registration_date || null,
    approvalDate:
      app.approval_date || (app.status === "approved" ? app.reviewed_at : null),
    reviewedAt: app.reviewed_at || null,
    phone: app.phone || null,
    countryCode: app.country_code || null,
    city: app.city || null,
    country: app.country || null,
    fullAddress: app.full_address || null,
    age: app.age ?? null,
    preferredLanguage: app.preferred_language || null,
    courseTitle:
      app.course_title || app.course_title_snapshot || app.course_slug || null,
    courseCode: app.course_code || null,
    courseLevel: app.course_level || null,
    preferredTiming: app.preferred_timing || null,
    qualification: app.qualification || null,
    experienceYears: app.experience_years || null,
    specialization: app.specialization || null,
    languagesKnown: Array.isArray(app.languages_known) ? app.languages_known : [],
    guardianName: app.guardian_name || null,
    guardianPhone: app.guardian_phone || null,
    guardianRelation: app.guardian_relation || null,
    generalEducation,
    islamicEducation,
    photoPath: app.photo_path || null,
    cvPath: app.cv_path || null,
    certificatePaths: Array.isArray(app.certificate_paths)
      ? app.certificate_paths
      : [],
    message: app.message || null,
    adminNotes: app.admin_notes || null,
  };
}

export function AdminApplicationsPanel({
  title = "Admission Applications",
  subtitle = "Search, sort, review private documents, and approve or reject student and teacher applications.",
  initialStatus = "all",
  initialType = "all",
}: AdminApplicationsPanelProps) {
  const { isRTL } = useTranslation();

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [globalTotal, setGlobalTotal] = useState(0);
  const [globalStats, setGlobalStats] = useState({
    total: 0,
    pending: 0,
    under_review: 0,
    approved: 0,
    rejected: 0,
    deferred: 0,
  });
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
  const [sortValue, setSortValue] = useState("created_at:desc");

  const [sortBy, sortDir] = useMemo(() => {
    const [col, dir] = sortValue.split(":");
    return [col || "created_at", dir === "asc" ? "asc" : "desc"];
  }, [sortValue]);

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

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToastMsg({ type, text });
    window.setTimeout(() => {
      setToastMsg((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  }, []);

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
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortDir,
      });
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (searchQuery) params.set("search", searchQuery);

      const res = await authFetch(`/api/admin/applications/?${params.toString()}`, {
        redirectOnUnauthorized: true,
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
      const filteredCount = Number(data.filteredTotal ?? data.total ?? 0);
      setTotal(filteredCount);
      setGlobalTotal(Number(data.globalTotal ?? data.stats?.total ?? filteredCount));
      if (data.stats) {
        setGlobalStats({
          total: Number(data.stats.total ?? filteredCount),
          pending: Number(data.stats.pending ?? 0),
          under_review: Number(data.stats.under_review ?? 0),
          approved: Number(data.stats.approved ?? 0),
          rejected: Number(data.stats.rejected ?? 0),
          deferred: Number(data.stats.deferred ?? 0),
        });
      }
      setTotalPages(Math.max(1, Number(data.totalPages || 1)));
    } catch {
      setErrorMsg("Unable to reach the server. Please try again.");
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, typeFilter, searchQuery, sortBy, sortDir]);

  useEffect(() => {
    void fetchApplications();
  }, [fetchApplications]);

  useDataSyncListener(["applications", "admissions", "registrations"], fetchApplications);

  const openDetailModal = async (app: ApplicationRecord) => {
    setSelected(app);
    setAdminNotes(app.admin_notes || "");
    setDetailLoading(true);
    try {
      const res = await authFetch(`/api/admin/applications/${app.id}/`, {
        redirectOnUnauthorized: true,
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
  };

  const handleStatusUpdate = async (
    applicationId: string,
    newStatus: ApplicationStatus
  ) => {
    setUpdatingStatus(true);
    try {
      const res = await authFetch(`/api/admin/applications/${applicationId}/`, {
        method: "PATCH",
        body: JSON.stringify({
          status: newStatus,
          adminNotes,
        }),
        redirectOnUnauthorized: true,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(
          "error",
          data.error ||
            (res.status === 409
              ? "Approval blocked due to an existing account conflict. No changes were applied."
              : "Failed to update application.")
        );
        return;
      }

      const updatedRow = data.application as Partial<ApplicationRecord> | undefined;
      const nowIso = new Date().toISOString();
      setApplications((prev) =>
        prev.map((item) =>
          item.id === applicationId
            ? {
                ...item,
                status: newStatus,
                admin_notes:
                  updatedRow?.admin_notes ?? (adminNotes.trim() || null),
                reviewed_at: updatedRow?.reviewed_at ?? nowIso,
                approval_date:
                  newStatus === "approved"
                    ? updatedRow?.reviewed_at ?? nowIso
                    : item.approval_date,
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
              reviewed_at: updatedRow?.reviewed_at ?? nowIso,
              approval_date:
                newStatus === "approved"
                  ? updatedRow?.reviewed_at ?? nowIso
                  : prev.approval_date,
            }
          : prev
      );

      emitDataChanged(
        "applications",
        "admissions",
        "registrations",
        "students",
        "teachers",
        "enrollments",
        "dashboard"
      );

      showToast(
        "success",
        `Application marked as ${STATUS_META[newStatus].label}.`
      );
      void fetchApplications();
    } catch {
      showToast("error", "Network error while updating application status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(total, (page - 1) * limit + applications.length);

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

      {/* Summary Stats (Global DB counts independent of pagination) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: "Total Applications", value: globalStats.total, color: "text-[var(--primary)]" },
          { label: "Pending", value: globalStats.pending, color: "text-amber-600" },
          { label: "Under Review", value: globalStats.under_review, color: "text-sky-600" },
          { label: "Approved", value: globalStats.approved, color: "text-emerald-600" },
          { label: "Rejected", value: globalStats.rejected, color: "text-red-600" },
          { label: "Deferred", value: globalStats.deferred, color: "text-[#9C7A27] dark:text-[#DFC260]" },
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

      {/* Filters & Sorting */}
      <div className="bg-card rounded-xl border border-[var(--border)] p-4 space-y-3">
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
              placeholder="Search by name, email, phone, or admission #..."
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
          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            <select
              value={sortValue}
              onChange={(e) => {
                setPage(1);
                setSortValue(e.target.value);
              }}
              aria-label="Sort applications"
              className="px-3.5 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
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
                      Applicant & Admission #
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Type
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Course / Role
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-[var(--text-muted)] uppercase text-xs tracking-wide">
                      Applied Date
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
                  {applications.map((app) => {
                    const programLabel =
                      app.applicant_type === "student"
                        ? app.course_title || app.course_title_snapshot || app.course_slug
                        : app.specialization || app.qualification;
                    const locationLabel = [app.city, app.country]
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <tr
                        key={app.id}
                        className="hover:bg-[var(--background-green)]/60 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div>
                            <p className="font-semibold text-[var(--text-primary)]">
                              {app.full_name || NOT_PROVIDED}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              {app.email || NOT_PROVIDED}
                            </p>
                            <p className="text-xs font-mono text-[var(--primary)] mt-0.5">
                              {app.application_number || NOT_PROVIDED}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                              app.applicant_type === "student"
                                ? "bg-[#E2F1E9] text-[#0D4D2F] dark:bg-[#C9A84C]/20 dark:text-[#F3E3AD]"
                                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                            }`}
                          >
                            {app.applicant_type === "student" ? (
                              <BookOpen className="w-3.5 h-3.5" />
                            ) : (
                              <GraduationCap className="w-3.5 h-3.5" />
                            )}
                            {app.applicant_type === "student" ? "Student" : "Teacher"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <p
                            className={
                              programLabel
                                ? "text-[var(--text-primary)] font-medium"
                                : "italic text-[var(--text-muted)]"
                            }
                          >
                            {programLabel || NOT_PROVIDED}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {locationLabel || NOT_PROVIDED}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] whitespace-nowrap">
                          {formatDateTime(app.applied_at || app.created_at)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusPill status={app.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void openDetailModal(app)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/10 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[var(--border)]">
              <p className="text-xs text-[var(--text-muted)]">
                Showing {rangeStart}–{rangeEnd} of {total} matching ({globalTotal} total)
              </p>
              {totalPages > 1 && (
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
              )}
            </div>
          </>
        )}
      </div>

      {/* Unified Comprehensive Details & Review Modal */}
      <RecordDetailsModal
        isOpen={Boolean(selected)}
        record={selected ? mapApplicationToDetails(selected) : null}
        loadingDetails={detailLoading}
        processing={updatingStatus}
        showAdminNotesInput
        adminNotesValue={adminNotes}
        onAdminNotesChange={setAdminNotes}
        onClose={closeDetailModal}
        onUnderReview={
          selected ? () => void handleStatusUpdate(selected.id, "under_review") : undefined
        }
        onDefer={
          selected ? () => void handleStatusUpdate(selected.id, "deferred") : undefined
        }
        onReject={
          selected ? () => void handleStatusUpdate(selected.id, "rejected") : undefined
        }
        onApprove={
          selected ? () => void handleStatusUpdate(selected.id, "approved") : undefined
        }
      />
    </div>
  );
}
