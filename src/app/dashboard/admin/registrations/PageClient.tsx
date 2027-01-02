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
  useAdminRegistrations,
  useToastHelpers,
  type Registration,
} from "@/hooks";
import {
  NOT_PROVIDED,
  displayValue,
  formatDateTime,
  formatSpecText,
} from "@/lib/admin-format";
import {
  Users,
  GraduationCap,
  MapPin,
  ArrowUpDown,
} from "lucide-react";

const typeOptions = [
  { value: "", label: "All Types" },
  { value: "student", label: "Students" },
  { value: "teacher", label: "Teachers" },
];

const statusOptions = [
  { value: "", label: "All Statuses" },
  { value: "pending", label: "Pending" },
  { value: "under_review", label: "Under Review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "deferred", label: "Deferred" },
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
  { value: "course:asc", label: "Course / Role (A–Z)" },
  { value: "admission_status:asc", label: "Admission Status" },
];

function mapRegistrationToDetails(reg: Registration): RecordDetailsData {
  const adm = reg.admission;
  return {
    recordKind: "registration",
    applicantType: reg.user_type,
    recordId: reg.id,
    applicationId: adm?.application_id || null,
    fullName: reg.full_name,
    email: reg.email || null,
    accountStatus: reg.status || null,
    applicationStatus: adm?.application_status || null,
    admissionNumber: adm?.admission_number || null,
    isFlagged: adm?.is_flagged || false,
    flagReason: adm?.flag_reason || null,
    // STRICT: appliedAt comes ONLY from linked application.created_at
    appliedAt: adm?.applied_at || null,
    registrationDate: adm?.registration_date || reg.created_at || null,
    approvalDate:
      adm?.approval_date ||
      (reg.status === "approved" ? reg.reviewed_at || null : null),
    reviewedAt: adm?.reviewed_at || reg.reviewed_at || null,
    phone: reg.phone || null,
    countryCode: adm?.country_code || null,
    city: adm?.city || reg.city || null,
    country: reg.country || null,
    fullAddress: adm?.full_address || reg.full_address || null,
    age: reg.age ?? null,
    preferredLanguage: adm?.preferred_language || reg.language || null,
    courseTitle: adm?.course_title || reg.courses?.title || null,
    courseCode: adm?.course_code || null,
    courseLevel: adm?.course_level || null,
    preferredTiming: adm?.preferred_timing || reg.preferred_timing || null,
    qualification:
      adm?.qualification || reg.qualification || reg.qualifications || null,
    experienceYears: adm?.experience_years ?? reg.experience_years ?? null,
    specialization: adm?.specialization || reg.specialization || null,
    languagesKnown:
      adm?.languages_known && adm.languages_known.length > 0
        ? adm.languages_known
        : reg.languages_known || [],
    bio: reg.bio ?? null,
    guardianName: adm?.guardian_name || reg.guardian_name || null,
    guardianPhone: adm?.guardian_phone || reg.guardian_phone || null,
    guardianRelation: adm?.guardian_relation || reg.guardian_relation || null,
    generalEducation: adm?.general_education || [],
    islamicEducation: adm?.islamic_education || [],
    legacyAcademicDetails: reg.qualifications || null,
    photoPath: adm?.photo_path || null,
    cvPath: adm?.cv_path || null,
    certificatePaths: adm?.certificate_paths || [],
    message: adm?.message || null,
    adminNotes: adm?.admin_notes || reg.admin_notes || null,
  };
}

export default function RegistrationsPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <RegistrationsContent />
      </AdminLayout>
    </AdminRoute>
  );
}

function RegistrationsContent() {
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [admissionStatusFilter, setAdmissionStatusFilter] = useState("");
  const [sortValue, setSortValue] = useState("applied_at:desc");

  const [sortBy, sortDir] = useMemo(() => {
    const [col, dir] = sortValue.split(":");
    return [col || "created_at", (dir === "asc" ? "asc" : "desc") as "asc" | "desc"];
  }, [sortValue]);

  const {
    data,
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
    updateRegistration,
    deleteRegistration,
    approveRegistration,
    rejectRegistration,
  } = useAdminRegistrations(1, 10, {
    userType: typeFilter,
    status: statusFilter,
    admissionStatus: admissionStatusFilter,
    sortBy,
    sortDir,
  });

  const { success: showSuccess, error: showError } = useToastHelpers();

  const [viewReg, setViewReg] = useState<Registration | null>(null);
  const [editReg, setEditReg] = useState<Registration | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");

  const openViewModal = (reg: Registration) => {
    setViewReg(reg);
    setAdminNotes(reg.admission?.admin_notes || reg.admin_notes || "");
  };

  const handleApprove = async (reg: Registration) => {
    setProcessingId(reg.id);
    try {
      await approveRegistration(reg.id, "", adminNotes);
      showSuccess(`${reg.full_name} approved successfully.`);
      setViewReg(null);
      setAdminNotes("");
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to approve registration.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (reg: Registration) => {
    setProcessingId(reg.id);
    try {
      await rejectRegistration(reg.id, "", adminNotes);
      showSuccess(`${reg.full_name} rejected.`);
      setViewReg(null);
      setAdminNotes("");
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to reject registration.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editReg) return;
    setSavingEdit(true);
    try {
      const formData = new FormData(e.currentTarget);
      await updateRegistration(editReg.id, {
        full_name: String(formData.get("full_name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        phone: String(formData.get("phone") || "").trim() || null,
        country: String(formData.get("country") || "").trim() || null,
        preferred_timing: String(formData.get("preferred_timing") || "").trim() || null,
        specialization: String(formData.get("specialization") || "").trim() || null,
        qualifications: String(formData.get("qualifications") || "").trim() || null,
        admin_notes: String(formData.get("admin_notes") || "").trim() || null,
      });
      showSuccess("Registration updated successfully.");
      setEditReg(null);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to update registration.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await deleteRegistration(deleteId);
      showSuccess("Registration deleted successfully.");
      setDeleteId(null);
      if (viewReg?.id === deleteId) setViewReg(null);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to delete registration.");
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "name",
      header: "Applicant",
      render: (r: Registration) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              r.user_type === "student"
                ? "bg-[#E2F1E9] dark:bg-[#C9A84C]/20"
                : "bg-emerald-100 dark:bg-emerald-900/30"
            }`}
          >
            {r.user_type === "student" ? (
              <Users className="w-5 h-5 text-[#0D4D2F] dark:text-[#F3E3AD]" />
            ) : (
              <GraduationCap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
              {displayValue(r.full_name)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {displayValue(r.email)}
            </p>
            <p className="text-[11px] font-mono text-[#0D4D2F] dark:text-[#F3E3AD] mt-0.5">
              {r.admission?.admission_number || NOT_PROVIDED}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (r: Registration) => (
        <span
          className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${
            r.user_type === "student"
              ? "bg-[#E2F1E9] text-[#0D4D2F] dark:bg-[#C9A84C]/20 dark:text-[#F3E3AD]"
              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
          }`}
        >
          {r.user_type === "student" ? "Student" : "Teacher"}
        </span>
      ),
    },
    {
      key: "course_or_role",
      header: "Course / Role",
      render: (r: Registration) => {
        const label =
          r.user_type === "student"
            ? r.admission?.course_title || r.courses?.title || null
            : (() => {
                const text = formatSpecText(
                  r.admission?.specialization ?? r.specialization
                );
                return text !== NOT_PROVIDED ? text : r.admission?.qualification || r.qualifications || null;
              })();
        return (
          <div className="min-w-[140px]">
            <p
              className={`text-sm ${
                label
                  ? "font-medium text-gray-900 dark:text-gray-100"
                  : "italic text-gray-400 dark:text-gray-500"
              }`}
            >
              {label || NOT_PROVIDED}
            </p>
            <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>
                {[r.admission?.city || r.city, r.country].filter(Boolean).join(", ") ||
                  NOT_PROVIDED}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: "applied_at",
      header: "Applied Date",
      render: (r: Registration) => {
        const appliedAt = r.admission?.applied_at;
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
      render: (r: Registration) => (
        <StatusBadge status={r.admission?.application_status} />
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r: Registration) => <StatusBadge status={r.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (r: Registration) => (
        <ActionButtons
          variant={r.status === "pending" ? "approval" : "default"}
          disabled={processingId === r.id}
          onView={() => openViewModal(r)}
          onApprove={r.status === "pending" ? () => void handleApprove(r) : undefined}
          onReject={r.status === "pending" ? () => void handleReject(r) : undefined}
          onEdit={() => setEditReg(r)}
          onDelete={() => setDeleteId(r.id)}
        />
      ),
    },
  ];

  const hasFilters = Boolean(search || typeFilter || statusFilter || admissionStatusFilter);

  return (
    <>
      <PageHeader
        title="Registrations"
        description="Review student and teacher registrations with synchronized admission data"
      />

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Total Registrations", value: stats.total ?? globalTotal, color: "text-gray-900 dark:text-gray-100" },
            { label: "Pending", value: stats.pending ?? 0, color: "text-amber-600" },
            { label: "Approved", value: stats.approved ?? 0, color: "text-emerald-600" },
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 mb-6">
          <div className="xl:col-span-2">
            <SearchInput
              value={search}
              onChange={(val) => {
                setPage(1);
                setSearch(val);
              }}
              placeholder="Search name, email, phone, or admission #..."
            />
          </div>
          <FilterSelect
            value={typeFilter}
            onChange={(val) => {
              setPage(1);
              setTypeFilter(val);
            }}
            options={typeOptions}
            placeholder="All Types"
          />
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
            options={statusOptions}
            placeholder="Registration Status"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Showing <span className="font-semibold text-gray-800 dark:text-gray-200">{data.length}</span> of{" "}
            <span className="font-semibold text-gray-800 dark:text-gray-200">{total}</span> matching ({globalTotal} total)
          </p>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
            <select
              aria-label="Sort registrations"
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
          <LoadingSkeleton rows={5} columns={7} />
        ) : data.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No registrations found"
            description={
              hasFilters ? "Try adjusting your search or filters" : "No registrations yet"
            }
          />
        ) : (
          <AdminTable
            data={data}
            columns={columns}
            keyExtractor={(r) => r.id}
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
        isOpen={Boolean(viewReg)}
        record={viewReg ? mapRegistrationToDetails(viewReg) : null}
        processing={Boolean(viewReg && processingId === viewReg.id)}
        showAdminNotesInput={Boolean(viewReg?.status === "pending")}
        adminNotesValue={adminNotes}
        onAdminNotesChange={setAdminNotes}
        onClose={() => {
          setViewReg(null);
          setAdminNotes("");
        }}
        onEdit={
          viewReg
            ? () => {
                const target = viewReg;
                setViewReg(null);
                setEditReg(target);
              }
            : undefined
        }
        onDelete={viewReg ? () => setDeleteId(viewReg.id) : undefined}
        onApprove={
          viewReg?.status === "pending" ? () => void handleApprove(viewReg) : undefined
        }
        onReject={
          viewReg?.status === "pending" ? () => void handleReject(viewReg) : undefined
        }
      />

      {/* Edit Registration Modal */}
      <AdminModal
        isOpen={Boolean(editReg)}
        onClose={() => setEditReg(null)}
        title="Edit Registration"
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditReg(null)}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-registration-form"
              disabled={savingEdit}
              className="px-4 py-2 bg-[#0D4D2F] hover:bg-[#146941] text-white rounded-lg transition-colors disabled:opacity-50"
            >
              {savingEdit ? "Saving..." : "Save Changes"}
            </button>
          </div>
        }
      >
        {editReg && (
          <form id="edit-registration-form" onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Full Name *
                </label>
                <input
                  name="full_name"
                  defaultValue={editReg.full_name}
                  required
                  className="w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Email *
                </label>
                <input
                  name="email"
                  type="email"
                  defaultValue={editReg.email}
                  required
                  className="w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Phone
                </label>
                <input
                  name="phone"
                  defaultValue={editReg.phone || ""}
                  className="w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Country
                </label>
                <input
                  name="country"
                  defaultValue={editReg.country || ""}
                  className="w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                />
              </div>
            </div>
            {editReg.user_type === "student" ? (
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Preferred Timing
                </label>
                <input
                  name="preferred_timing"
                  defaultValue={editReg.preferred_timing || ""}
                  className="w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Specialization
                  </label>
                  <input
                    name="specialization"
                    defaultValue={editReg.specialization || ""}
                    className="w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Qualifications
                  </label>
                  <input
                    name="qualifications"
                    defaultValue={editReg.qualifications || ""}
                    className="w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                  />
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Admin Notes
              </label>
              <textarea
                name="admin_notes"
                rows={3}
                defaultValue={editReg.admin_notes || ""}
                className="w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
              />
            </div>
          </form>
        )}
      </AdminModal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Registration"
        message="Are you sure you want to delete this registration? This action cannot be undone."
        confirmText="Delete"
        type="danger"
        isLoading={deleting}
      />
    </>
  );
}