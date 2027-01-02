"use client";

import { useMemo, useState } from "react";
import { AdminRoute } from "@/components/auth/ProtectedRoute";
import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  AdminCard,
  AdminTable,
  SearchInput,
  FilterSelect,
  Pagination,
  StatusBadge,
  ActionButtons,
  PageHeader,
  EmptyState,
  LoadingSkeleton,
  AdminModal,
  ConfirmDialog,
  RecordDetailsModal,
  type RecordDetailsData,
} from "@/components/admin";
import {
  useTeachers,
  useTeacherMutations,
  useToastHelpers,
  type Teacher,
} from "@/hooks";
import { authFetch } from "@/lib/api-client";
import {
  NOT_PROVIDED,
  displayValue,
  formatDateTime,
  formatSpecText,
  normalizeSpecList,
} from "@/lib/admin-format";
import { emitDataChanged } from "@/lib/data-sync";
import {
  GraduationCap,
  Plus,
  ArrowUpDown,
} from "lucide-react";

const accountStatusOptions = [
  { value: "", label: "All Account Statuses" },
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "inactive", label: "Inactive" },
  { value: "rejected", label: "Rejected" },
  { value: "suspended", label: "Suspended" },
];

const admissionStatusOptions = [
  { value: "", label: "All Admission Statuses" },
  { value: "pending", label: "Pending" },
  { value: "under_review", label: "Under Review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "deferred", label: "Deferred" },
  { value: "none", label: "No Application" },
];

const sortOptions = [
  { value: "applied_at:desc", label: "Applied Date (Newest)" },
  { value: "applied_at:asc", label: "Applied Date (Oldest)" },
  { value: "created_at:desc", label: "Registered (Newest)" },
  { value: "created_at:asc", label: "Registered (Oldest)" },
  { value: "full_name:asc", label: "Name (A–Z)" },
  { value: "full_name:desc", label: "Name (Z–A)" },
  { value: "specialization:asc", label: "Specialization (A–Z)" },
  { value: "admission_status:asc", label: "Admission Status" },
];

function mapTeacherToDetails(teacher: Teacher): RecordDetailsData {
  const adm = teacher.admission;
  return {
    recordKind: "teacher",
    applicantType: "teacher",
    recordId: teacher.id,
    applicationId: adm?.application_id || null,
    fullName: teacher.full_name,
    email: teacher.email || null,
    accountStatus: teacher.status || null,
    applicationStatus: adm?.application_status || null,
    admissionNumber: adm?.admission_number || null,
    isFlagged: adm?.is_flagged || false,
    flagReason: adm?.flag_reason || null,
    appliedAt: adm?.applied_at || null,
    registrationDate: adm?.registration_date || teacher.created_at || null,
    approvalDate: adm?.approval_date || teacher.approved_at || null,
    reviewedAt: adm?.reviewed_at || null,
    phone: teacher.phone || null,
    countryCode: adm?.country_code || null,
    city: adm?.city || null,
    country: teacher.country || null,
    fullAddress: adm?.full_address || null,
    age: null,
    preferredLanguage: adm?.preferred_language || null,
    courseTitle: null,
    courseCode: null,
    courseLevel: null,
    preferredTiming: null,
    qualification:
      adm?.qualification || teacher.qualification || teacher.qualifications || null,
    experienceYears: adm?.experience_years ?? teacher.experience_years ?? null,
    specialization: adm?.specialization || teacher.specialization || null,
    languagesKnown:
      adm?.languages_known && adm.languages_known.length > 0
        ? adm.languages_known
        : teacher.languages_known || [],
    bio: teacher.bio ?? null,
    guardianName: null,
    guardianPhone: null,
    guardianRelation: null,
    generalEducation: adm?.general_education || [],
    islamicEducation: adm?.islamic_education || [],
    legacyAcademicDetails: teacher.qualifications || null,
    photoPath: adm?.photo_path || null,
    cvPath: adm?.cv_path || null,
    certificatePaths: adm?.certificate_paths || [],
    message: adm?.message || null,
    adminNotes: adm?.admin_notes || null,
  };
}

export default function TeachersPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <TeachersContent />
      </AdminLayout>
    </AdminRoute>
  );
}

function TeachersContent() {
  const [statusFilter, setStatusFilter] = useState("");
  const [admissionStatusFilter, setAdmissionStatusFilter] = useState("");
  const [sortValue, setSortValue] = useState("applied_at:desc");

  const [sortBy, sortDir] = useMemo(() => {
    const [col, dir] = sortValue.split(":");
    return [col || "created_at", (dir === "asc" ? "asc" : "desc") as "asc" | "desc"];
  }, [sortValue]);

  const {
    data: teachers,
    total,
    globalTotal,
    stats,
    page,
    limit,
    search,
    loading,
    totalPages,
    setPage,
    setSearch,
    refetch,
  } = useTeachers(1, 10, {
    status: statusFilter,
    admissionStatus: admissionStatusFilter,
    sortBy,
    sortDir,
  });

  const {
    createTeacher,
    updateTeacher,
    deleteTeacher,
    isCreating,
    isUpdating,
    isDeleting,
  } = useTeacherMutations();
  const { success: showSuccess, error: showError } = useToastHelpers();

  const [viewTeacher, setViewTeacher] = useState<Teacher | null>(null);
  const [editTeacher, setEditTeacher] = useState<Teacher | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState("");

  const openViewModal = (teacher: Teacher) => {
    setViewTeacher(teacher);
    setAdminNotes(teacher.admission?.admin_notes || "");
  };

  const handleDecision = async (
    teacher: Teacher,
    action: "approved" | "rejected" | "under_review" | "deferred"
  ) => {
    setProcessingId(teacher.id);
    try {
      const appId = teacher.admission?.application_id;
      if (appId) {
        const res = await authFetch(`/api/admin/applications/${appId}/`, {
          method: "PATCH",
          body: JSON.stringify({
            status: action,
            adminNotes,
          }),
          redirectOnUnauthorized: true,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          showError(json.error || `Failed to update application to ${action}.`);
          return;
        }
        showSuccess(`Teacher application marked as ${action.replace(/_/g, " ")}.`);
      } else {
        if (action !== "approved" && action !== "rejected") {
          showError("This teacher has no linked admission application.");
          return;
        }
        await updateTeacher(teacher.id, {
          status: action === "approved" ? "active" : "rejected",
        });
      }
      emitDataChanged(
        "teachers",
        "applications",
        "admissions",
        "registrations",
        "dashboard"
      );
      setViewTeacher(null);
      setAdminNotes("");
      await refetch();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to process decision.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateTeacher = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    try {
      await createTeacher({
        full_name: String(formData.get("full_name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        phone: String(formData.get("phone") || "").trim() || null,
        country: String(formData.get("country") || "").trim() || null,
        specialization: String(formData.get("specialization") || "").trim() || null,
        qualification: String(formData.get("qualifications") || "").trim() || null,
        qualifications: String(formData.get("qualifications") || "").trim() || null,
        experience_years: String(formData.get("experience_years") || "").trim() || null,
        languages_known: String(formData.get("languages_known") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        bio: String(formData.get("bio") || "").trim() || null,
        status: (formData.get("status") as Teacher["status"]) || "pending",
      });
      setAddOpen(false);
      await refetch();
    } catch {
      // Toast already surfaced by useAdminMutation; keep modal open for correction
    }
  };

  const handleUpdateTeacher = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editTeacher) return;

    const formData = new FormData(e.currentTarget);
    try {
      await updateTeacher(editTeacher.id, {
        full_name: String(formData.get("full_name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        phone: String(formData.get("phone") || "").trim() || null,
        country: String(formData.get("country") || "").trim() || null,
        specialization: String(formData.get("specialization") || "").trim() || null,
        qualification: String(formData.get("qualifications") || "").trim() || null,
        qualifications: String(formData.get("qualifications") || "").trim() || null,
        experience_years: String(formData.get("experience_years") || "").trim() || null,
        languages_known: String(formData.get("languages_known") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        bio: String(formData.get("bio") || "").trim() || null,
        status: formData.get("status") as Teacher["status"],
      });
      setEditTeacher(null);
      await refetch();
    } catch {
      // Toast already surfaced by useAdminMutation; keep modal open for correction
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteTeacher(deleteId);
      setDeleteId(null);
      if (viewTeacher?.id === deleteId) setViewTeacher(null);
      await refetch();
    } catch {
      // Toast already surfaced by useAdminMutation
    }
  };

  const columns = [
    {
      key: "name",
      header: "Teacher",
      render: (teacher: Teacher) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
              {displayValue(teacher.full_name)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {displayValue(teacher.email)}
            </p>
            <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
              {teacher.admission?.admission_number || NOT_PROVIDED}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "specialization",
      header: "Specialization & Qualification",
      render: (teacher: Teacher) => {
        const specs = normalizeSpecList(
          teacher.admission?.specialization ?? teacher.specialization
        );
        const qualification =
          teacher.admission?.qualification || teacher.qualification || teacher.qualifications;
        return (
          <div className="space-y-1 min-w-[160px]">
            {specs.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {specs.slice(0, 2).map((spec, i) => (
                  <span
                    key={`${spec}-${i}`}
                    className="px-2 py-0.5 text-xs bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-full"
                  >
                    {spec}
                  </span>
                ))}
                {specs.length > 2 && (
                  <span className="text-xs text-gray-400">+{specs.length - 2}</span>
                )}
              </div>
            ) : (
              <span className="text-xs italic text-gray-400 dark:text-gray-500">
                {NOT_PROVIDED}
              </span>
            )}
            {qualification && (
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">
                {qualification}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "applied_at",
      header: "Applied Date",
      render: (teacher: Teacher) => {
        const appliedAt = teacher.admission?.applied_at;
        return (
          <span
            className={`text-xs whitespace-nowrap ${
              appliedAt
                ? "text-gray-700 dark:text-gray-300"
                : "italic text-gray-400 dark:text-gray-500"
            }`}
          >
            {formatDateTime(appliedAt)}
          </span>
        );
      },
    },
    {
      key: "admission_status",
      header: "Admission Status",
      render: (teacher: Teacher) => (
        <StatusBadge status={teacher.admission?.application_status} />
      ),
    },
    {
      key: "status",
      header: "Account Status",
      render: (teacher: Teacher) => <StatusBadge status={teacher.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (teacher: Teacher) => {
        const canQuickDecide =
          teacher.admission?.application_status === "pending" ||
          teacher.admission?.application_status === "under_review" ||
          teacher.status === "pending";
        return (
          <ActionButtons
            disabled={processingId === teacher.id}
            onView={() => openViewModal(teacher)}
            onApprove={
              canQuickDecide ? () => void handleDecision(teacher, "approved") : undefined
            }
            onReject={
              canQuickDecide ? () => void handleDecision(teacher, "rejected") : undefined
            }
            onEdit={() => setEditTeacher(teacher)}
            onDelete={() => setDeleteId(teacher.id)}
          />
        );
      },
    },
  ];

  const hasFilters = Boolean(search || statusFilter || admissionStatusFilter);

  return (
    <>
      <PageHeader
        title="Teachers"
        description="Manage teaching staff and synchronized teacher applications"
        action={
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#0D4D2F] hover:bg-[#146941] text-white rounded-lg transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Teacher
          </button>
        }
      />

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
          {[
            { label: "Total Teachers", value: stats.total ?? globalTotal, color: "text-gray-900 dark:text-gray-100" },
            { label: "Active", value: stats.active ?? 0, color: "text-emerald-600" },
            { label: "Pending", value: stats.pending ?? 0, color: "text-amber-600" },
            { label: "Inactive", value: stats.inactive ?? 0, color: "text-gray-500" },
            { label: "Rejected", value: stats.rejected ?? 0, color: "text-red-600" },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3"
            >
              <p className="text-xs text-gray-500 dark:text-gray-400">{item.label}</p>
              <p className={`text-xl font-bold mt-0.5 ${item.color}`}>{item.value}</p>
            </div>
          ))}
        </div>
      )}

      <AdminCard>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
          <div className="xl:col-span-2">
            <SearchInput
              value={search}
              onChange={(val) => {
                setPage(1);
                setSearch(val);
              }}
              placeholder="Search name, email, specialization, or admission #..."
            />
          </div>
          <FilterSelect
            value={admissionStatusFilter}
            onChange={(val) => {
              setPage(1);
              setAdmissionStatusFilter(val);
            }}
            options={admissionStatusOptions}
            placeholder="Admission Status"
          />
          <FilterSelect
            value={statusFilter}
            onChange={(val) => {
              setPage(1);
              setStatusFilter(val);
            }}
            options={accountStatusOptions}
            placeholder="Account Status"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Showing <span className="font-semibold text-gray-800 dark:text-gray-200">{teachers.length}</span> of{" "}
            <span className="font-semibold text-gray-800 dark:text-gray-200">{total}</span> matching ({globalTotal} total)
          </p>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
            <select
              aria-label="Sort teachers"
              value={sortValue}
              onChange={(e) => {
                setPage(1);
                setSortValue(e.target.value);
              }}
              className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/25 focus:border-[#C9A84C]"
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={5} columns={6} />
        ) : teachers.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No teachers found"
            description={
              hasFilters
                ? "Try adjusting your search or filter selections"
                : "No teachers have been registered yet"
            }
          />
        ) : (
          <AdminTable
            data={teachers}
            columns={columns}
            keyExtractor={(t) => t.id}
          />
        )}

        <Pagination
          currentPage={page}
          totalPages={totalPages}
          totalItems={total}
          itemsPerPage={limit}
          onPageChange={setPage}
          className="mt-6"
        />
      </AdminCard>

      {/* Comprehensive View Details Modal */}
      <RecordDetailsModal
        isOpen={Boolean(viewTeacher)}
        record={viewTeacher ? mapTeacherToDetails(viewTeacher) : null}
        processing={Boolean(viewTeacher && processingId === viewTeacher.id)}
        showAdminNotesInput={Boolean(viewTeacher?.admission?.application_id)}
        adminNotesValue={adminNotes}
        onAdminNotesChange={setAdminNotes}
        onClose={() => {
          setViewTeacher(null);
          setAdminNotes("");
        }}
        onEdit={
          viewTeacher
            ? () => {
                const target = viewTeacher;
                setViewTeacher(null);
                setEditTeacher(target);
              }
            : undefined
        }
        onDelete={viewTeacher ? () => setDeleteId(viewTeacher.id) : undefined}
        onUnderReview={
          viewTeacher?.admission?.application_id
            ? () => void handleDecision(viewTeacher, "under_review")
            : undefined
        }
        onDefer={
          viewTeacher?.admission?.application_id
            ? () => void handleDecision(viewTeacher, "deferred")
            : undefined
        }
        onApprove={
          viewTeacher
            ? () => void handleDecision(viewTeacher, "approved")
            : undefined
        }
        onReject={
          viewTeacher
            ? () => void handleDecision(viewTeacher, "rejected")
            : undefined
        }
      />

      {/* Add Teacher Modal */}
      <AdminModal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Teacher"
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-teacher-form"
              disabled={isCreating}
              className="px-4 py-2 bg-[#0D4D2F] hover:bg-[#146941] text-white rounded-lg transition-colors disabled:opacity-50"
            >
              {isCreating ? "Creating..." : "Create Teacher"}
            </button>
          </div>
        }
      >
        <form id="add-teacher-form" onSubmit={handleCreateTeacher} className="space-y-4">
          <TeacherFormFields />
        </form>
      </AdminModal>

      {/* Edit Teacher Modal */}
      <AdminModal
        isOpen={Boolean(editTeacher)}
        onClose={() => setEditTeacher(null)}
        title="Edit Teacher"
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditTeacher(null)}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-teacher-form"
              disabled={isUpdating}
              className="px-4 py-2 bg-[#0D4D2F] hover:bg-[#146941] text-white rounded-lg transition-colors disabled:opacity-50"
            >
              {isUpdating ? "Saving..." : "Save Changes"}
            </button>
          </div>
        }
      >
        {editTeacher && (
          <form id="edit-teacher-form" onSubmit={handleUpdateTeacher} className="space-y-4">
            <TeacherFormFields initial={editTeacher} />
          </form>
        )}
      </AdminModal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Teacher"
        message="Are you sure you want to delete this teacher? This action cannot be undone."
        confirmText="Delete"
        type="danger"
        isLoading={isDeleting}
      />
    </>
  );
}

function TeacherFormFields({ initial }: { initial?: Teacher }) {
  const inputClass =
    "w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/25 focus:border-[#C9A84C] bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100";

  const initialSpec = initial
    ? (() => {
        const text = formatSpecText(initial.admission?.specialization ?? initial.specialization);
        return text === NOT_PROVIDED ? "" : text;
      })()
    : "";

  const initialLangs = initial
    ? (initial.admission?.languages_known?.length
        ? initial.admission.languages_known
        : initial.languages_known || []
      ).join(", ")
    : "";

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Full Name *
          </label>
          <input name="full_name" defaultValue={initial?.full_name || ""} className={inputClass} required />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Email *
          </label>
          <input name="email" type="email" defaultValue={initial?.email || ""} className={inputClass} required />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Phone
          </label>
          <input name="phone" defaultValue={initial?.phone || ""} className={inputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Country
          </label>
          <input name="country" defaultValue={initial?.country || ""} className={inputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Experience (Years)
          </label>
          <input
            name="experience_years"
            defaultValue={initial?.admission?.experience_years ?? initial?.experience_years ?? ""}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Specialization (comma separated)
          </label>
          <input name="specialization" defaultValue={initialSpec} className={inputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Languages Known (comma separated)
          </label>
          <input name="languages_known" defaultValue={initialLangs} className={inputClass} />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Qualifications
        </label>
        <textarea
          name="qualifications"
          rows={2}
          defaultValue={initial?.admission?.qualification || initial?.qualifications || initial?.qualification || ""}
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Bio / Summary
        </label>
        <textarea name="bio" rows={2} defaultValue={initial?.bio || ""} className={inputClass} />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Account Status
        </label>
        <select name="status" defaultValue={initial?.status || "pending"} className={inputClass}>
          {accountStatusOptions.slice(1).map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>
    </>
  );
}