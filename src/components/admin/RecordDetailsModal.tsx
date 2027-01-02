"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  Edit2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Pause,
  Phone,
  Shield,
  Trash2,
  User,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { authFetch } from "@/lib/api-client";
import { StatusBadge } from "./StatusBadge";
import {
  NOT_PROVIDED,
  displayValue,
  formatAge,
  formatDateTime,
  formatExperience,
  formatLanguageLabel,
  formatPhone,
  formatSpecText,
} from "@/lib/admin-format";

export interface DetailsEducationItem {
  id?: string;
  education_type?: string | null;
  institution_name?: string | null;
  degree_title?: string | null;
  completion_year?: number | null;
  details?: string | null;
}

export interface RecordDetailsData {
  recordKind: "student" | "teacher" | "registration" | "application";
  applicantType: "student" | "teacher";
  recordId: string;
  applicationId: string | null;

  // Identity & status
  fullName: string;
  email: string | null;
  accountStatus: string | null;
  applicationStatus: string | null;
  admissionNumber: string | null;
  isFlagged?: boolean;
  flagReason?: string | null;

  // Timeline (strictly separated; NEVER substitute registrationDate for appliedAt)
  appliedAt: string | null;
  registrationDate: string | null;
  approvalDate: string | null;
  reviewedAt: string | null;

  // Contact & personal
  phone: string | null;
  countryCode: string | null;
  city: string | null;
  country: string | null;
  fullAddress: string | null;
  age: number | null;
  preferredLanguage: string | null;

  // Student course fields
  courseTitle: string | null;
  courseCode: string | null;
  courseLevel: string | null;
  preferredTiming: string | null;

  // Teacher fields
  qualification: string | null;
  experienceYears: string | number | null;
  specialization: string | string[] | null;
  languagesKnown: string[] | null;
  bio?: string | null;

  // Guardian fields
  guardianName: string | null;
  guardianPhone: string | null;
  guardianRelation: string | null;

  // Education (split strictly)
  generalEducation: DetailsEducationItem[];
  islamicEducation: DetailsEducationItem[];
  legacyAcademicDetails?: string | null;

  // Private storage paths (signed URLs fetched on demand via /api/admin/applications/[id]/file-url/)
  photoPath: string | null;
  cvPath: string | null;
  certificatePaths: string[];

  // Messages & notes
  message: string | null;
  adminNotes: string | null;
}

interface SignedFileState {
  key: string;
  kind: "photo" | "cv" | "certificate";
  url: string;
  expiresInSeconds: number;
}

export interface RecordDetailsModalProps {
  record: RecordDetailsData | null;
  isOpen: boolean;
  loadingDetails?: boolean;
  processing?: boolean;
  showAdminNotesInput?: boolean;
  adminNotesValue?: string;
  onAdminNotesChange?: (value: string) => void;
  onClose: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onUnderReview?: () => void;
  onDefer?: () => void;
}

export function RecordDetailsModal({
  record,
  isOpen,
  loadingDetails = false,
  processing = false,
  showAdminNotesInput = false,
  adminNotesValue,
  onAdminNotesChange,
  onClose,
  onEdit,
  onDelete,
  onApprove,
  onReject,
  onUnderReview,
  onDefer,
}: RecordDetailsModalProps) {
  const [signedFiles, setSignedFiles] = useState<Record<string, SignedFileState>>({});
  const [loadingFileKey, setLoadingFileKey] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Reset signed links whenever the selected record changes
  useEffect(() => {
    setSignedFiles({});
    setFileError(null);
    setAvatarUrl(null);

    if (!isOpen || !record?.applicationId || !record?.photoPath) return;

    let cancelled = false;
    const params = new URLSearchParams({
      kind: "photo",
      path: record.photoPath,
    });
    authFetch(
      `/api/admin/applications/${record.applicationId}/file-url/?${params.toString()}`,
      { redirectOnUnauthorized: true }
    )
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        return data?.url ? (data.url as string) : null;
      })
      .then((url) => {
        if (!cancelled && url) setAvatarUrl(url);
      })
      .catch(() => {
        // Silently keep icon fallback if photo signed URL cannot be fetched
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, record?.applicationId, record?.photoPath]);

  // Escape key dismissal
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  if (!isOpen || !record) return null;

  const isStudent = record.applicantType === "student";
  const hasAnyDocs = Boolean(
    record.photoPath || record.cvPath || record.certificatePaths.length > 0
  );
  const hasGuardianData = Boolean(
    record.guardianName || record.guardianPhone || record.guardianRelation
  );
  const showGuardianSection = isStudent || hasGuardianData;

  const handleLoadSignedFile = async (
    kind: "photo" | "cv" | "certificate",
    path: string,
    key: string
  ) => {
    if (!record.applicationId) {
      setFileError("No linked application found for this private document.");
      return;
    }
    setLoadingFileKey(key);
    setFileError(null);
    try {
      const params = new URLSearchParams({ kind, path });
      const res = await authFetch(
        `/api/admin/applications/${record.applicationId}/file-url/?${params.toString()}`,
        { redirectOnUnauthorized: true }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setFileError(data.error || "Could not generate a temporary signed link.");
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
      if (kind === "photo") setAvatarUrl(data.url);
    } catch {
      setFileError("Network error while requesting temporary document link.");
    } finally {
      setLoadingFileKey(null);
    }
  };

  // Avoid showing legacy academic_details if identical to an education item already shown
  const normalizedEduSet = new Set(
    [...record.generalEducation, ...record.islamicEducation]
      .map((e) => (e.details || e.degree_title || e.institution_name || "").trim().toLowerCase())
      .filter(Boolean)
  );
  const distinctLegacyAcademic =
    record.legacyAcademicDetails &&
    record.legacyAcademicDetails.trim() &&
    !normalizedEduSet.has(record.legacyAcademicDetails.trim().toLowerCase())
      ? record.legacyAcademicDetails.trim()
      : null;

  const kindLabel =
    record.recordKind === "application"
      ? `${isStudent ? "Student" : "Teacher"} Application`
      : record.recordKind === "registration"
        ? `${isStudent ? "Student" : "Teacher"} Registration`
        : isStudent
          ? "Student Record"
          : "Teacher Record";

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${record.fullName} details`}
    >
      <div
        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800/60">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full shrink-0 overflow-hidden flex items-center justify-center border-2 ${
                isStudent
                  ? "bg-[#E2F1E9] border-[#0D4D2F]/20 dark:bg-[#C9A84C]/20 dark:border-[#C9A84C]/30"
                  : "bg-emerald-100 border-emerald-200 dark:bg-emerald-900/30 dark:border-emerald-800"
              }`}
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={record.fullName}
                  className="w-full h-full object-cover"
                />
              ) : isStudent ? (
                <User className="w-7 h-7 text-[#0D4D2F] dark:text-[#F3E3AD]" />
              ) : (
                <GraduationCap className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-gray-100 truncate">
                  {displayValue(record.fullName)}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    isStudent
                      ? "bg-[#E2F1E9] text-[#0D4D2F] dark:bg-[#C9A84C]/20 dark:text-[#F3E3AD]"
                      : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                  }`}
                >
                  {isStudent ? (
                    <BookOpen className="w-3 h-3" />
                  ) : (
                    <GraduationCap className="w-3 h-3" />
                  )}
                  {kindLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {record.accountStatus && (
                  <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                    <span>Account:</span>
                    <StatusBadge status={record.accountStatus} />
                  </div>
                )}
                <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                  <span>Application:</span>
                  <StatusBadge status={record.applicationStatus} />
                </div>
              </div>

              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 font-mono">
                Admission #:{" "}
                <span className="font-semibold text-[#0D4D2F] dark:text-[#F3E3AD]">
                  {displayValue(record.admissionNumber)}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-200/70 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700 transition-colors shrink-0"
            aria-label="Close details modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {loadingDetails && (
            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D4D2F] dark:text-[#DFC260]" />
              Synchronizing latest admission details...
            </div>
          )}

          {record.isFlagged && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:border-amber-700 dark:text-amber-200 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Flagged for Manual Review</p>
                <p className="text-xs mt-0.5">
                  {displayValue(record.flagReason)}
                </p>
              </div>
            </div>
          )}

          {/* 1. Admission & Timeline */}
          <SectionCard icon={Calendar} title="Admission & Timeline">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <FieldItem
                label="Admission Number"
                value={displayValue(record.admissionNumber)}
                mono={Boolean(record.admissionNumber)}
              />
              <FieldItem
                label="Application Status"
                value={displayValue(
                  record.applicationStatus
                    ? record.applicationStatus.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
                    : null
                )}
              />
              <FieldItem
                label="Applied Date & Time"
                value={formatDateTime(record.appliedAt)}
              />
              <FieldItem
                label="Registration Date"
                value={formatDateTime(record.registrationDate)}
              />
              <FieldItem
                label="Approval Date"
                value={formatDateTime(record.approvalDate)}
              />
              <FieldItem
                label="Last Reviewed"
                value={formatDateTime(record.reviewedAt)}
              />
            </div>
          </SectionCard>

          {/* 2. Personal & Contact Information */}
          <SectionCard icon={User} title="Personal & Contact Information">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <FieldItem
                icon={User}
                label="Full Name"
                value={displayValue(record.fullName)}
              />
              <FieldItem
                icon={Mail}
                label="Email Address"
                value={displayValue(record.email)}
              />
              <FieldItem
                icon={Phone}
                label="Phone Number"
                value={formatPhone(record.countryCode, record.phone)}
              />
              <FieldItem
                icon={Calendar}
                label="Age"
                value={formatAge(record.age)}
              />
              <FieldItem
                icon={Globe}
                label="Preferred Language"
                value={formatLanguageLabel(record.preferredLanguage)}
              />
              <FieldItem
                icon={MapPin}
                label="City"
                value={displayValue(record.city)}
              />
              <FieldItem
                icon={MapPin}
                label="Country"
                value={displayValue(record.country)}
              />
              <div className="sm:col-span-2">
                <FieldItem
                  icon={MapPin}
                  label="Full Address"
                  value={displayValue(record.fullAddress)}
                />
              </div>
            </div>
          </SectionCard>

          {/* 3. Course & Schedule (Student) OR Teaching Profile (Teacher) */}
          {isStudent ? (
            <SectionCard icon={BookOpen} title="Course & Schedule">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldItem
                  label="Selected Course"
                  value={displayValue(record.courseTitle)}
                />
                <FieldItem
                  label="Preferred Timing"
                  value={displayValue(record.preferredTiming)}
                />
                <FieldItem
                  label="Course Code"
                  value={displayValue(record.courseCode)}
                  mono={Boolean(record.courseCode)}
                />
                <FieldItem
                  label="Course Level"
                  value={displayValue(record.courseLevel)}
                />
              </div>
            </SectionCard>
          ) : (
            <SectionCard icon={Award} title="Teaching Profile">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldItem
                  label="Qualification"
                  value={displayValue(record.qualification)}
                />
                <FieldItem
                  label="Experience"
                  value={formatExperience(record.experienceYears)}
                />
                <FieldItem
                  label="Specialization"
                  value={formatSpecText(record.specialization)}
                />
                <FieldItem
                  label="Languages Known"
                  value={
                    record.languagesKnown && record.languagesKnown.length > 0
                      ? record.languagesKnown.map(formatLanguageLabel).join(", ")
                      : NOT_PROVIDED
                  }
                />
                {record.bio !== undefined && (
                  <div className="sm:col-span-2">
                    <FieldItem
                      label="Biography / Summary"
                      value={displayValue(record.bio)}
                    />
                  </div>
                )}
              </div>
            </SectionCard>
          )}

          {/* 4. Guardian Information */}
          {showGuardianSection && (
            <SectionCard
              icon={Shield}
              title="Parent / Guardian Information"
              accent="amber"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FieldItem
                  label="Guardian Name"
                  value={displayValue(record.guardianName)}
                />
                <FieldItem
                  label="Guardian Phone"
                  value={displayValue(record.guardianPhone)}
                />
                <FieldItem
                  label="Relationship"
                  value={displayValue(record.guardianRelation)}
                />
              </div>
            </SectionCard>
          )}

          {/* 5. General Educational Background */}
          <SectionCard icon={GraduationCap} title="Educational Background">
            {record.generalEducation.length > 0 || distinctLegacyAcademic ? (
              <div className="space-y-2.5">
                {record.generalEducation.map((edu, idx) => (
                  <EducationCard key={edu.id || `gen-${idx}`} item={edu} />
                ))}
                {distinctLegacyAcademic && (
                  <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5">
                      Academic Details
                    </p>
                    {distinctLegacyAcademic}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {NOT_PROVIDED}
              </p>
            )}
          </SectionCard>

          {/* 6. Islamic Education */}
          <SectionCard icon={BookOpen} title="Islamic Education">
            {record.islamicEducation.length > 0 ? (
              <div className="space-y-2.5">
                {record.islamicEducation.map((edu, idx) => (
                  <EducationCard key={edu.id || `isl-${idx}`} item={edu} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {NOT_PROVIDED}
              </p>
            )}
          </SectionCard>

          {/* 7. Profile Photo & Uploaded Documents */}
          <SectionCard icon={FileText} title="Profile Photo & Uploaded Documents">
            {hasAnyDocs ? (
              <div className="space-y-3">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Files are stored privately. Temporary signed links expire after 2 minutes.
                </p>

                <div className="flex flex-wrap gap-2">
                  {record.photoPath && (
                    <FileActionButton
                      label="View Profile Photo"
                      icon={ImageIcon}
                      loading={loadingFileKey === "photo"}
                      disabled={!record.applicationId}
                      onClick={() =>
                        void handleLoadSignedFile("photo", record.photoPath as string, "photo")
                      }
                    />
                  )}
                  {record.cvPath && (
                    <FileActionButton
                      label="View CV / Resume"
                      icon={FileText}
                      loading={loadingFileKey === "cv"}
                      disabled={!record.applicationId}
                      onClick={() =>
                        void handleLoadSignedFile("cv", record.cvPath as string, "cv")
                      }
                    />
                  )}
                  {record.certificatePaths.map((certPath, idx) => (
                    <FileActionButton
                      key={certPath}
                      label={`Certificate ${idx + 1}`}
                      icon={FileText}
                      loading={loadingFileKey === `cert-${idx}`}
                      disabled={!record.applicationId}
                      onClick={() =>
                        void handleLoadSignedFile("certificate", certPath, `cert-${idx}`)
                      }
                    />
                  ))}
                </div>

                {fileError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {fileError}
                  </p>
                )}

                {Object.values(signedFiles).length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-gray-200 dark:border-gray-700">
                    {Object.values(signedFiles).map((file) => (
                      <div
                        key={file.key}
                        className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 flex flex-col gap-2"
                      >
                        {file.kind === "photo" && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={file.url}
                            alt="Uploaded applicant photo"
                            className="w-32 h-32 object-cover rounded-lg border border-gray-200 dark:border-gray-700"
                          />
                        )}
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D4D2F] dark:text-[#F3E3AD] hover:underline w-fit"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open {file.kind} (expires in {file.expiresInSeconds}s)
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {NOT_PROVIDED}
              </p>
            )}
          </SectionCard>

          {/* 8. Applicant Message & Admin Notes */}
          <SectionCard icon={MessageSquare} title="Message & Admin Notes">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Applicant Message
                </p>
                <p className="text-sm text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                  {displayValue(record.message)}
                </p>
              </div>

              <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                {showAdminNotesInput && onAdminNotesChange ? (
                  <>
                    <label
                      htmlFor="record-details-admin-notes"
                      className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5"
                    >
                      Internal Admin Review Notes
                    </label>
                    <textarea
                      id="record-details-admin-notes"
                      rows={3}
                      value={adminNotesValue ?? ""}
                      onChange={(e) => onAdminNotesChange(e.target.value)}
                      placeholder="Add verification notes, interview feedback, or decision rationale..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/25 focus:border-[#C9A84C]"
                    />
                  </>
                ) : (
                  <>
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Internal Admin Notes
                    </p>
                    <p className="text-sm text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                      {displayValue(record.adminNotes)}
                    </p>
                  </>
                )}
              </div>
            </div>
          </SectionCard>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {onEdit && (
              <button
                type="button"
                disabled={processing}
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0D4D2F]/25 dark:border-[#C9A84C]/35 text-[#0D4D2F] dark:text-[#F3E3AD] bg-white dark:bg-gray-900 hover:bg-[#E2F1E9]/60 dark:hover:bg-[#C9A84C]/15 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Edit2 className="w-3.5 h-3.5" />
                Edit
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                disabled={processing}
                onClick={onDelete}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 bg-white dark:bg-gray-900 hover:bg-red-50 dark:hover:bg-red-900/30 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onUnderReview && (
              <button
                type="button"
                disabled={processing}
                onClick={onUnderReview}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-300 dark:border-sky-800 text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-900/20 hover:bg-sky-100 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Eye className="w-3.5 h-3.5" />
                Under Review
              </button>
            )}
            {onDefer && (
              <button
                type="button"
                disabled={processing}
                onClick={onDefer}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A84C]/45 dark:border-[#C9A84C]/40 text-[#7A5E14] dark:text-[#F3E3AD] bg-[#F7EED3]/70 dark:bg-[#C9A84C]/15 hover:bg-[#F7EED3] dark:hover:bg-[#C9A84C]/25 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Pause className="w-3.5 h-3.5" />
                Defer
              </button>
            )}
            {onReject && (
              <button
                type="button"
                disabled={processing}
                onClick={onReject}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {processing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserX className="w-3.5 h-3.5" />
                )}
                Reject
              </button>
            )}
            {onApprove && (
              <button
                type="button"
                disabled={processing}
                onClick={onApprove}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {processing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5" />
                )}
                Approve
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionCard({
  icon: Icon,
  title,
  accent = "default",
  children,
}: {
  icon: typeof User;
  title: string;
  accent?: "default" | "amber";
  children: React.ReactNode;
}) {
  const wrapperClass =
    accent === "amber"
      ? "rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-900/10 p-4"
      : "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/40 p-4";
  const headingClass =
    accent === "amber"
      ? "text-amber-800 dark:text-amber-300"
      : "text-gray-900 dark:text-gray-100";

  return (
    <section className={wrapperClass}>
      <h3 className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-3 ${headingClass}`}>
        <Icon className="w-4 h-4 shrink-0" />
        {title}
      </h3>
      {children}
    </section>
  );
}

function FieldItem({
  icon: Icon,
  label,
  value,
  mono = false,
}: {
  icon?: typeof Mail;
  label: string;
  value: string;
  mono?: boolean;
}) {
  const isMissing = value === NOT_PROVIDED;
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 flex items-center gap-1">
        {Icon && <Icon className="w-3 h-3 shrink-0" />}
        {label}
      </p>
      <p
        className={`text-sm mt-0.5 break-words ${
          isMissing
            ? "italic text-gray-400 dark:text-gray-500"
            : mono
              ? "font-mono font-semibold text-gray-900 dark:text-gray-100"
              : "font-medium text-gray-900 dark:text-gray-100"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function EducationCard({ item }: { item: DetailsEducationItem }) {
  return (
    <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          {displayValue(item.institution_name)}
        </p>
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          {item.completion_year ? `Completed: ${item.completion_year}` : NOT_PROVIDED}
        </span>
      </div>
      <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">
        Degree / Level: <span className="font-medium">{displayValue(item.degree_title)}</span>
      </p>
      {item.details && item.details.trim() && (
        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 whitespace-pre-wrap">
          {item.details}
        </p>
      )}
    </div>
  );
}

function FileActionButton({
  label,
  icon: Icon,
  loading,
  disabled,
  onClick,
}: {
  label: string;
  icon: typeof FileText;
  loading: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={loading || disabled}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs font-semibold text-[#0D4D2F] dark:text-[#F3E3AD] hover:bg-[#E2F1E9]/60 dark:hover:bg-[#C9A84C]/15 transition-colors disabled:opacity-50"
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
