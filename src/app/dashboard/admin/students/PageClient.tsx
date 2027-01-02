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
  useStudents,
  useStudentMutations,
  useCourses,
  useToastHelpers,
  type Student,
} from "@/hooks";
import { authFetch } from "@/lib/api-client";
import {
  NOT_PROVIDED,
  displayValue,
  formatDateTime,
} from "@/lib/admin-format";
import { emitDataChanged } from "@/lib/data-sync";
import {
  Users,
  Plus,
  Phone,
  MapPin,
  UserPlus,
  ArrowUpDown,
} from "lucide-react";

const countries = [
  "Pakistan", "Saudi Arabia", "UAE", "USA", "UK", "Canada", "Australia",
  "India", "Bangladesh", "Egypt", "Turkey", "Malaysia", "Indonesia", "Other"
];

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
  { value: "course:asc", label: "Course (A–Z)" },
  { value: "admission_status:asc", label: "Admission Status" },
];

const languageOptions = [
  { value: "en", label: "English" },
  { value: "ar", label: "Arabic" },
  { value: "ur", label: "Urdu" },
];

function mapStudentToDetails(student: Student): RecordDetailsData {
  const adm = student.admission;
  return {
    recordKind: "student",
    applicantType: "student",
    recordId: student.id,
    applicationId: adm?.application_id || null,
    fullName: student.full_name,
    email: student.email || null,
    accountStatus: student.status || null,
    applicationStatus: adm?.application_status || null,
    admissionNumber: adm?.admission_number || null,
    isFlagged: adm?.is_flagged || false,
    flagReason: adm?.flag_reason || null,
    // STRICT: appliedAt comes ONLY from linked application.created_at
    appliedAt: adm?.applied_at || null,
    registrationDate: adm?.registration_date || student.created_at || null,
    approvalDate: adm?.approval_date || student.approved_at || null,
    reviewedAt: adm?.reviewed_at || null,
    phone: student.phone || null,
    countryCode: adm?.country_code || null,
    city: adm?.city || student.city || null,
    country: student.country || null,
    fullAddress: adm?.full_address || student.full_address || null,
    age: student.age ?? null,
    preferredLanguage: adm?.preferred_language || student.language || null,
    courseTitle: adm?.course_title || null,
    courseCode: adm?.course_code || null,
    courseLevel: adm?.course_level || null,
    preferredTiming: adm?.preferred_timing || student.preferred_timing || null,
    qualification: null,
    experienceYears: null,
    specialization: null,
    languagesKnown: [],
    guardianName: adm?.guardian_name || student.guardian_name || null,
    guardianPhone: adm?.guardian_phone || student.guardian_phone || null,
    guardianRelation: adm?.guardian_relation || student.guardian_relation || null,
    generalEducation: adm?.general_education || [],
    islamicEducation: adm?.islamic_education || [],
    legacyAcademicDetails: student.academic_details || null,
    photoPath: adm?.photo_path || null,
    cvPath: adm?.cv_path || null,
    certificatePaths: adm?.certificate_paths || [],
    message: adm?.message || null,
    adminNotes: adm?.admin_notes || null,
  };
}

export default function StudentsPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <StudentsContent />
      </AdminLayout>
    </AdminRoute>
  );
}

function StudentsContent() {
  const [statusFilter, setStatusFilter] = useState("");
  const [admissionStatusFilter, setAdmissionStatusFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [sortValue, setSortValue] = useState("applied_at:desc");

  const [sortBy, sortDir] = useMemo(() => {
    const [col, dir] = sortValue.split(":");
    return [col || "created_at", (dir === "asc" ? "asc" : "desc") as "asc" | "desc"];
  }, [sortValue]);

  const {
    data: students,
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
  } = useStudents(1, 10, {
    status: statusFilter,
    admissionStatus: admissionStatusFilter,
    course: courseFilter,
    sortBy,
    sortDir,
  });

  const { data: courses } = useCourses(1, 100);
  const {
    createStudent,
    updateStudent,
    deleteStudent,
    isCreating,
    isUpdating,
    isDeleting,
  } = useStudentMutations();
  const { success: showSuccess, error: showError } = useToastHelpers();

  const [viewStudent, setViewStudent] = useState<Student | null>(null);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState("");

  const courseOptions = useMemo(() => {
    const opts = [{ value: "", label: "All Courses" }];
    for (const c of courses || []) {
      opts.push({ value: c.id, label: c.title });
    }
    return opts;
  }, [courses]);

  const openViewModal = (student: Student) => {
    setViewStudent(student);
    setAdminNotes(student.admission?.admin_notes || "");
  };

  const handleDecision = async (
    student: Student,
    action: "approved" | "rejected" | "under_review" | "deferred"
  ) => {
    setProcessingId(student.id);
    try {
      const appId = student.admission?.application_id;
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
        showSuccess(`Student application marked as ${action.replace(/_/g, " ")}.`);
      } else {
        // Legacy unlinked student: only approve/reject status update on student row
        if (action !== "approved" && action !== "rejected") {
          showError("This student has no linked admission application.");
          return;
        }
        await updateStudent(student.id, {
          status: action === "approved" ? "active" : "rejected",
        });
      }
      emitDataChanged(
        "students",
        "applications",
        "admissions",
        "registrations",
        "enrollments",
        "dashboard"
      );
      setViewStudent(null);
      setAdminNotes("");
      await refetch();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to process decision.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateStudent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const ageRaw = String(formData.get("age") || "").trim();
    try {
      await createStudent({
        full_name: String(formData.get("full_name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        phone: String(formData.get("phone") || "").trim() || null,
        country: String(formData.get("country") || "").trim() || null,
        city: String(formData.get("city") || "").trim() || null,
        full_address: String(formData.get("full_address") || "").trim() || null,
        age: ageRaw ? parseInt(ageRaw, 10) : null,
        language: String(formData.get("language") || "").trim() || null,
        guardian_name: String(formData.get("guardian_name") || "").trim() || null,
        guardian_phone: String(formData.get("guardian_phone") || "").trim() || null,
        guardian_relation: String(formData.get("guardian_relation") || "").trim() || null,
        academic_details: String(formData.get("academic_details") || "").trim() || null,
        status: (formData.get("status") as Student["status"]) || "pending",
      });
      setAddOpen(false);
      await refetch();
    } catch {
      // Toast already surfaced by useAdminMutation; keep modal open for correction
    }
  };

  const handleUpdateStudent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editStudent) return;

    const formData = new FormData(e.currentTarget);
    const ageRaw = String(formData.get("age") || "").trim();
    try {
      await updateStudent(editStudent.id, {
        full_name: String(formData.get("full_name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        phone: String(formData.get("phone") || "").trim() || null,
        country: String(formData.get("country") || "").trim() || null,
        city: String(formData.get("city") || "").trim() || null,
        full_address: String(formData.get("full_address") || "").trim() || null,
        age: ageRaw ? parseInt(ageRaw, 10) : null,
        language: String(formData.get("language") || "").trim() || null,
        guardian_name: String(formData.get("guardian_name") || "").trim() || null,
        guardian_phone: String(formData.get("guardian_phone") || "").trim() || null,
        guardian_relation: String(formData.get("guardian_relation") || "").trim() || null,
        academic_details: String(formData.get("academic_details") || "").trim() || null,
        status: formData.get("status") as Student["status"],
      });
      setEditStudent(null);
      await refetch();
    } catch {
      // Toast already surfaced by useAdminMutation; keep modal open for correction
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteStudent(deleteId);
      setDeleteId(null);
      if (viewStudent?.id === deleteId) setViewStudent(null);
      await refetch();
    } catch {
      // Toast already surfaced by useAdminMutation
    }
  };

  const columns = [
    {
      key: "name",
      header: "Student",
      render: (student: Student) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <div className="w-10 h-10 bg-[#E2F1E9] dark:bg-[#C9A84C]/20 rounded-full flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-[#0D4D2F] dark:text-[#F3E3AD]" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
              {displayValue(student.full_name)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {displayValue(student.email)}
            </p>
            <p className="text-[11px] font-mono text-[#0D4D2F] dark:text-[#F3E3AD] mt-0.5">
              {student.admission?.admission_number || NOT_PROVIDED}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      render: (student: Student) => (
        <div className="space-y-1 text-xs text-gray-600 dark:text-gray-300">
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span>{displayValue(student.phone)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span>
              {[student.admission?.city || student.city, student.country]
                .filter(Boolean)
                .join(", ") || NOT_PROVIDED}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "course",
      header: "Course",
      render: (student: Student) => {
        const courseTitle = student.admission?.course_title;
        return (
          <div className="min-w-[140px]">
            <p
              className={`text-sm ${
                courseTitle
                  ? "font-medium text-gray-900 dark:text-gray-100"
                  : "italic text-gray-400 dark:text-gray-500"
              }`}
            >
              {courseTitle || NOT_PROVIDED}
            </p>
            {student.admission?.preferred_timing && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {student.admission.preferred_timing}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "applied_at",
      header: "Applied Date",
      render: (student: Student) => {
        const appliedAt = student.admission?.applied_at;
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
      render: (student: Student) => (
        <StatusBadge status={student.admission?.application_status} />
      ),
    },
    {
      key: "status",
      header: "Account Status",
      render: (student: Student) => <StatusBadge status={student.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (student: Student) => {
        const canQuickDecide =
          student.admission?.application_status === "pending" ||
          student.admission?.application_status === "under_review" ||
          student.status === "pending";
        return (
          <ActionButtons
            disabled={processingId === student.id}
            onView={() => openViewModal(student)}
            onApprove={
              canQuickDecide ? () => void handleDecision(student, "approved") : undefined
            }
            onReject={
              canQuickDecide ? () => void handleDecision(student, "rejected") : undefined
            }
            onEdit={() => setEditStudent(student)}
            onDelete={() => setDeleteId(student.id)}
          />
        );
      },
    },
  ];

  const hasFilters = Boolean(search || statusFilter || admissionStatusFilter || courseFilter);

  return (
    <>
      <PageHeader
        title="Students"
        description="Manage enrolled students and synchronized admission applications"
        action={
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#0D4D2F] hover:bg-[#146941] text-white rounded-lg transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Student
          </button>
        }
      />

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
          {[
            { label: "Total Students", value: stats.total ?? globalTotal, color: "text-gray-900 dark:text-gray-100" },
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
            value={courseFilter}
            onChange={(val) => {
              setPage(1);
              setCourseFilter(val);
            }}
            options={courseOptions}
            placeholder="All Courses"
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
            options={accountStatusOptions}
            placeholder="Account Status"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Showing <span className="font-semibold text-gray-800 dark:text-gray-200">{students.length}</span> of{" "}
            <span className="font-semibold text-gray-800 dark:text-gray-200">{total}</span> matching ({globalTotal} total)
          </p>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
            <select
              aria-label="Sort students"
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
        ) : students.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="No students found"
            description={
              hasFilters
                ? "Try adjusting your search or filter selections"
                : "No students have been registered yet"
            }
          />
        ) : (
          <AdminTable
            data={students}
            columns={columns}
            keyExtractor={(s) => s.id}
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
        isOpen={Boolean(viewStudent)}
        record={viewStudent ? mapStudentToDetails(viewStudent) : null}
        processing={Boolean(viewStudent && processingId === viewStudent.id)}
        showAdminNotesInput={Boolean(viewStudent?.admission?.application_id)}
        adminNotesValue={adminNotes}
        onAdminNotesChange={setAdminNotes}
        onClose={() => {
          setViewStudent(null);
          setAdminNotes("");
        }}
        onEdit={
          viewStudent
            ? () => {
                const target = viewStudent;
                setViewStudent(null);
                setEditStudent(target);
              }
            : undefined
        }
        onDelete={
          viewStudent
            ? () => {
                setDeleteId(viewStudent.id);
              }
            : undefined
        }
        onUnderReview={
          viewStudent?.admission?.application_id
            ? () => void handleDecision(viewStudent, "under_review")
            : undefined
        }
        onDefer={
          viewStudent?.admission?.application_id
            ? () => void handleDecision(viewStudent, "deferred")
            : undefined
        }
        onApprove={
          viewStudent
            ? () => void handleDecision(viewStudent, "approved")
            : undefined
        }
        onReject={
          viewStudent
            ? () => void handleDecision(viewStudent, "rejected")
            : undefined
        }
      />

      {/* Add Student Modal */}
      <AdminModal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Student"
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
              form="add-student-form"
              disabled={isCreating}
              className="px-4 py-2 bg-[#0D4D2F] hover:bg-[#146941] text-white rounded-lg transition-colors disabled:opacity-50"
            >
              {isCreating ? "Creating..." : "Create Student"}
            </button>
          </div>
        }
      >
        <form id="add-student-form" onSubmit={handleCreateStudent} className="space-y-4">
          <StudentFormFields />
        </form>
      </AdminModal>

      {/* Edit Student Modal */}
      <AdminModal
        isOpen={Boolean(editStudent)}
        onClose={() => setEditStudent(null)}
        title="Edit Student"
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditStudent(null)}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-student-form"
              disabled={isUpdating}
              className="px-4 py-2 bg-[#0D4D2F] hover:bg-[#146941] text-white rounded-lg transition-colors disabled:opacity-50"
            >
              {isUpdating ? "Saving..." : "Save Changes"}
            </button>
          </div>
        }
      >
        {editStudent && (
          <form id="edit-student-form" onSubmit={handleUpdateStudent} className="space-y-4">
            <StudentFormFields initial={editStudent} />
          </form>
        )}
      </AdminModal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Student"
        message="Are you sure you want to delete this student? This action cannot be undone."
        confirmText="Delete"
        type="danger"
        isLoading={isDeleting}
      />
    </>
  );
}

function StudentFormFields({ initial }: { initial?: Student }) {
  const inputClass =
    "w-full px-3.5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/25 focus:border-[#C9A84C] bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100";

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
            Age
          </label>
          <input name="age" type="number" min={3} max={120} defaultValue={initial?.age ?? ""} className={inputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Preferred Language
          </label>
          <select
            name="language"
            defaultValue={initial?.admission?.preferred_language || initial?.language || "en"}
            className={inputClass}
          >
            {languageOptions.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            City
          </label>
          <input
            name="city"
            defaultValue={initial?.admission?.city || initial?.city || ""}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Country
          </label>
          <select name="country" defaultValue={initial?.country || ""} className={inputClass}>
            <option value="">Select country</option>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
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
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Full Address
        </label>
        <input
          name="full_address"
          defaultValue={initial?.admission?.full_address || initial?.full_address || ""}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-gray-200 dark:border-gray-700">
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Guardian Name
          </label>
          <input
            name="guardian_name"
            defaultValue={initial?.admission?.guardian_name || initial?.guardian_name || ""}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Guardian Phone
          </label>
          <input
            name="guardian_phone"
            defaultValue={initial?.admission?.guardian_phone || initial?.guardian_phone || ""}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Relationship
          </label>
          <input
            name="guardian_relation"
            defaultValue={initial?.admission?.guardian_relation || initial?.guardian_relation || ""}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Academic Details
        </label>
        <textarea
          name="academic_details"
          rows={2}
          defaultValue={initial?.academic_details || ""}
          className={inputClass}
        />
      </div>
    </>
  );
}