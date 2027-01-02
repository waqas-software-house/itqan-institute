"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  User,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  AlertCircle,
  RotateCcw,
  ShieldCheck,
  Send,
  Pencil,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { getAdmissionCopy } from "@/lib/admission/i18n";
import {
  DRAFT_STORAGE_KEY,
  EXPERIENCE_OPTIONS,
  QUALIFICATION_OPTIONS,
  SLUG_TO_TRANSLATION_KEY,
  SPECIALIZATION_OPTIONS,
  TEACHING_LANGUAGES,
  TIMING_OPTIONS,
  UPLOAD_LIMITS,
} from "@/lib/admission/constants";
import { isPasswordStrong, validateClientFile } from "@/lib/admission/validation";
import { compressPhotoForUpload } from "@/lib/admission/image-compress";
import { courses as fallbackCourses } from "@/lib/courses-data";
import { CountrySelect } from "./CountrySelect";
import { PhoneInput } from "./PhoneInput";
import { PasswordField } from "./PasswordField";
import { FileUploader } from "./FileUploader";
import { TurnstileWidget } from "./TurnstileWidget";
import { AdmissionSuccess } from "./AdmissionSuccess";
import type {
  AdmissionDraft,
  ApplicantType,
  CourseOption,
  EducationDraftItem,
  SubmittedApplication,
  UploadedFileItem,
} from "./types";

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `itq-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function createEmptyDraft(preferredLanguage: "en" | "ar" | "ur"): AdmissionDraft {
  return {
    idempotencyKey: generateIdempotencyKey(),
    applicantType: "student",
    step: 1,
    fullName: "",
    email: "",
    countryCode: "+1",
    phone: "",
    country: "",
    city: "",
    fullAddress: "",
    age: "",
    preferredLanguage,
    guardianName: "",
    guardianPhone: "",
    guardianRelation: "",
    education: [],
    courseId: "",
    preferredTiming: "",
    qualification: "",
    experienceYears: "",
    specialization: "",
    languagesKnown: [],
    message: "",
  };
}

export function AdmissionWizard() {
  const { language, isRTL, t } = useTranslation();
  const copy = useMemo(() => getAdmissionCopy(language), [language]);
  const searchParams = useSearchParams();
  const courseParam = searchParams.get("course");

  const [draft, setDraft] = useState<AdmissionDraft>(() =>
    createEmptyDraft("en")
  );
  const [draftLoaded, setDraftLoaded] = useState(false);

  // Sensitive / binary state — NEVER persisted in localStorage
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [photoItems, setPhotoItems] = useState<UploadedFileItem[]>([]);
  const [cvItems, setCvItems] = useState<UploadedFileItem[]>([]);
  const [certificateItems, setCertificateItems] = useState<UploadedFileItem[]>([]);
  const [captchaToken, setCaptchaToken] = useState("");

  // Courses loaded from API (Supabase with graceful catalog fallback)
  const [courses, setCourses] = useState<CourseOption[]>(() =>
    fallbackCourses.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      level: c.level,
      category: c.category,
    }))
  );
  const [preselectedCourseNotice, setPreselectedCourseNotice] = useState(false);

  // Errors & submission state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedApplication | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const submitLockRef = useRef(false);
  const formTopRef = useRef<HTMLDivElement>(null);

  // 1. Load saved text-only draft from localStorage once on client mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AdmissionDraft>;
        setDraft((prev) => ({
          ...prev,
          ...parsed,
          idempotencyKey: parsed.idempotencyKey || prev.idempotencyKey,
          step:
            typeof parsed.step === "number" && parsed.step >= 1 && parsed.step <= 4
              ? parsed.step
              : 1,
          education: Array.isArray(parsed.education) ? parsed.education : [],
          languagesKnown: Array.isArray(parsed.languagesKnown)
            ? parsed.languagesKnown
            : [],
        }));
      }
    } catch {
      // Ignore corrupt draft
    } finally {
      setDraftLoaded(true);
    }
  }, []);

  // 2. Persist text-only draft automatically (never passwords or files)
  useEffect(() => {
    if (!draftLoaded || submitted) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [draft, draftLoaded, submitted]);

  // 3. Load published courses from database-backed API
  useEffect(() => {
    let active = true;
    fetch("/api/courses/")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list = Array.isArray(data.courses) ? data.courses : Array.isArray(data) ? data : [];
        if (list.length > 0) {
          setCourses(
            list.map((c: Record<string, unknown>) => ({
              id: String(c.id || ""),
              slug: String(c.slug || ""),
              title: String(c.title || ""),
              level: String(c.level || "Beginner"),
              category: c.category ? String(c.category) : undefined,
            }))
          );
        }
      })
      .catch(() => {
        // Fallback courses already loaded
      });
    return () => {
      active = false;
    };
  }, []);

  // 4. Preselect course when arriving from a course page (?course=id-or-slug)
  useEffect(() => {
    if (!draftLoaded || !courseParam || courses.length === 0) return;
    const match = courses.find(
      (c) =>
        c.id === courseParam ||
        c.slug.toLowerCase() === courseParam.toLowerCase()
    );
    if (match) {
      setDraft((prev) => ({
        ...prev,
        applicantType: "student",
        courseId: match.id,
      }));
      setPreselectedCourseNotice(true);
    }
  }, [draftLoaded, courseParam, courses]);

  const updateDraft = useCallback(<K extends keyof AdmissionDraft>(
    key: K,
    value: AdmissionDraft[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  }, []);

  const parsedAge = draft.age.trim() === "" ? null : parseInt(draft.age, 10);
  const isMinor =
    draft.applicantType === "student" &&
    parsedAge !== null &&
    !Number.isNaN(parsedAge) &&
    parsedAge < 18;

  const getCourseDisplayTitle = useCallback(
    (course: CourseOption) => {
      const key = SLUG_TO_TRANSLATION_KEY[course.slug];
      if (language !== "en" && key) {
        const translated = t(`courseData.${key}.title`);
        if (translated && !translated.startsWith("courseData.")) return translated;
      }
      return course.title;
    },
    [language, t]
  );

  // Upload a single file with XHR progress tracking
  const uploadFileToServer = useCallback(
    async (
      itemId: string,
      originalFile: File,
      kind: "photo" | "document",
      setList: React.Dispatch<React.SetStateAction<UploadedFileItem[]>>
    ) => {
      let fileToUpload = originalFile;

      if (kind === "photo") {
        setList((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? { ...it, status: "compressing", progress: 15, error: undefined }
              : it
          )
        );
        fileToUpload = await compressPhotoForUpload(
          originalFile,
          UPLOAD_LIMITS.photo.maxBytes
        );
      }

      const clientError = validateClientFile(fileToUpload, kind);
      if (clientError) {
        setList((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? { ...it, status: "error", progress: 0, error: clientError, file: originalFile }
              : it
          )
        );
        return;
      }

      setList((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? { ...it, status: "uploading", progress: 10, fileName: fileToUpload.name, size: fileToUpload.size, error: undefined }
            : it
        )
      );

      await new Promise<void>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/admissions/upload/");

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const pct = Math.min(98, Math.round((event.loaded / event.total) * 100));
            setList((prev) =>
              prev.map((it) => (it.id === itemId ? { ...it, progress: pct } : it))
            );
          }
        };

        xhr.onload = () => {
          try {
            const res = JSON.parse(xhr.responseText || "{}");
            if (xhr.status >= 200 && xhr.status < 300 && res.path) {
              setList((prev) =>
                prev.map((it) =>
                  it.id === itemId
                    ? {
                        ...it,
                        status: "uploaded",
                        progress: 100,
                        path: res.path,
                        error: undefined,
                      }
                    : it
                )
              );
            } else {
              setList((prev) =>
                prev.map((it) =>
                  it.id === itemId
                    ? {
                        ...it,
                        status: "error",
                        progress: 0,
                        error: res.error || copy.upload.failed,
                        file: originalFile,
                      }
                    : it
                )
              );
            }
          } catch {
            setList((prev) =>
              prev.map((it) =>
                it.id === itemId
                  ? {
                      ...it,
                      status: "error",
                      progress: 0,
                      error: copy.upload.failed,
                      file: originalFile,
                    }
                  : it
              )
            );
          }
          resolve();
        };

        xhr.onerror = () => {
          setList((prev) =>
            prev.map((it) =>
              it.id === itemId
                ? {
                    ...it,
                    status: "error",
                    progress: 0,
                    error: copy.upload.failed,
                    file: originalFile,
                  }
                : it
            )
          );
          resolve();
        };

        const fd = new FormData();
        fd.append("file", fileToUpload);
        fd.append("kind", kind);
        fd.append("draftId", draft.idempotencyKey);
        xhr.send(fd);
      });
    },
    [copy.upload.failed, draft.idempotencyKey]
  );

  const handlePhotoFiles = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const itemId = generateIdempotencyKey();
    const previewUrl = URL.createObjectURL(file);
    setPhotoItems([
      {
        id: itemId,
        fileName: file.name,
        size: file.size,
        kind: "photo",
        status: "compressing",
        progress: 5,
        previewUrl,
        file,
      },
    ]);
    void uploadFileToServer(itemId, file, "photo", setPhotoItems);
  };

  const handleCvFiles = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const itemId = generateIdempotencyKey();
    setCvItems([
      {
        id: itemId,
        fileName: file.name,
        size: file.size,
        kind: "document",
        status: "uploading",
        progress: 5,
        file,
      },
    ]);
    void uploadFileToServer(itemId, file, "document", setCvItems);
  };

  const handleCertificateFiles = (files: FileList) => {
    const remaining = Math.max(0, 5 - certificateItems.length);
    const chosen = Array.from(files).slice(0, remaining);
    chosen.forEach((file) => {
      const itemId = generateIdempotencyKey();
      setCertificateItems((prev) => [
        ...prev,
        {
          id: itemId,
          fileName: file.name,
          size: file.size,
          kind: "document",
          status: "uploading",
          progress: 5,
          file,
        },
      ]);
      void uploadFileToServer(itemId, file, "document", setCertificateItems);
    });
  };

  // Focus & scroll to first invalid field
  const focusFirstError = (fieldErrors: Record<string, string>) => {
    const firstKey = Object.keys(fieldErrors)[0];
    if (!firstKey) return;
    const idMap: Record<string, string> = {
      fullName: "admission-fullName",
      email: "admission-email",
      phone: "admission-phone",
      country: "admission-country",
      age: "admission-age",
      guardianName: "admission-guardianName",
      guardianPhone: "admission-guardianPhone",
      courseId: "admission-courseId",
      preferredTiming: "admission-timing",
      qualification: "admission-qualification",
      experienceYears: "admission-experience",
      specialization: "admission-specialization",
      languagesKnown: "admission-languages",
      password: "admission-password",
      confirmPassword: "admission-confirm-password",
    };
    const el = document.getElementById(idMap[firstKey] || "");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => el.focus(), 200);
    } else {
      formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Step validations
  const validateStep = (targetStep: number): Record<string, string> => {
    const errs: Record<string, string> = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^\+?[0-9\s\-()]{7,20}$/;

    if (targetStep === 1) {
      if (draft.fullName.trim().length < 2) errs.fullName = copy.errors.required;
      if (!emailRegex.test(draft.email.trim())) errs.email = copy.errors.invalidEmail;
      if (!phoneRegex.test(draft.phone.trim())) errs.phone = copy.errors.invalidPhone;
      if (!draft.country.trim()) errs.country = copy.errors.required;

      if (draft.applicantType === "student") {
        if (parsedAge === null || Number.isNaN(parsedAge) || parsedAge < 3 || parsedAge > 120) {
          errs.age = copy.errors.invalidAge;
        } else if (parsedAge < 18) {
          if (draft.guardianName.trim().length < 2) {
            errs.guardianName = copy.errors.guardianRequired;
          }
          if (!phoneRegex.test(draft.guardianPhone.trim())) {
            errs.guardianPhone = copy.errors.guardianRequired;
          }
        }
      }
    }

    if (targetStep === 2 && draft.applicantType === "teacher") {
      if (!draft.qualification) errs.qualification = copy.errors.qualificationRequired;
      if (!draft.experienceYears) errs.experienceYears = copy.errors.experienceRequired;
      if (!draft.specialization) errs.specialization = copy.errors.specializationRequired;
      if (draft.languagesKnown.length === 0) errs.languagesKnown = copy.errors.languagesRequired;
    }

    if (targetStep === 3) {
      if (draft.applicantType === "student") {
        if (!draft.courseId) errs.courseId = copy.errors.courseRequired;
        if (!draft.preferredTiming) errs.preferredTiming = copy.errors.timingRequired;
      }
      if (!isPasswordStrong(password)) errs.password = copy.errors.passwordWeak;
      if (confirmPassword !== password) errs.confirmPassword = copy.errors.passwordMismatch;
    }

    return errs;
  };

  const goToStep = (nextStep: number) => {
    setBannerError("");
    if (nextStep > draft.step) {
      const stepErrors = validateStep(draft.step);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        setBannerError(copy.errors.fixErrorsBanner);
        focusFirstError(stepErrors);
        return;
      }
    }
    setErrors({});
    updateDraft("step", nextStep);
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleClearForm = () => {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setDraft(createEmptyDraft(language));
    setPassword("");
    setConfirmPassword("");
    setPhotoItems([]);
    setCvItems([]);
    setCertificateItems([]);
    setErrors({});
    setBannerError("");
    setPreselectedCourseNotice(false);
    setConfirmClearOpen(false);
  };

  const addEducationRow = () => {
    const newRow: EducationDraftItem = {
      id: generateIdempotencyKey(),
      educationType: "general",
      institutionName: "",
      degreeTitle: "",
      completionYear: "",
      details: "",
    };
    updateDraft("education", [...draft.education, newRow]);
  };

  const updateEducationRow = (
    id: string,
    patch: Partial<EducationDraftItem>
  ) => {
    updateDraft(
      "education",
      draft.education.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const removeEducationRow = (id: string) => {
    updateDraft(
      "education",
      draft.education.filter((row) => row.id !== id)
    );
  };

  const toggleLanguageKnown = (langLabel: string) => {
    const exists = draft.languagesKnown.includes(langLabel);
    updateDraft(
      "languagesKnown",
      exists
        ? draft.languagesKnown.filter((l) => l !== langLabel)
        : [...draft.languagesKnown, langLabel]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    setBannerError("");

    // Re-validate steps 1, 2, 3 before sending
    for (const s of [1, 2, 3]) {
      const stepErrs = validateStep(s);
      if (Object.keys(stepErrs).length > 0) {
        setErrors(stepErrs);
        setBannerError(copy.errors.fixErrorsBanner);
        updateDraft("step", s);
        setTimeout(() => focusFirstError(stepErrs), 80);
        return;
      }
    }

    const activeUploads = [...photoItems, ...cvItems, ...certificateItems].some(
      (i) => i.status === "uploading" || i.status === "compressing"
    );
    if (activeUploads) {
      setBannerError(copy.upload.uploading);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admissions/submit/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicantType: draft.applicantType,
          idempotencyKey: draft.idempotencyKey,
          captchaToken,
          fullName: draft.fullName,
          email: draft.email,
          countryCode: draft.countryCode,
          phone: draft.phone,
          country: draft.country,
          city: draft.city,
          fullAddress: draft.fullAddress,
          age: draft.applicantType === "student" ? parsedAge : null,
          preferredLanguage: draft.preferredLanguage,
          guardianName: isMinor ? draft.guardianName : "",
          guardianPhone: isMinor ? draft.guardianPhone : "",
          guardianRelation: isMinor ? draft.guardianRelation : "",
          education: draft.education
            .filter((row) => row.institutionName.trim().length > 0)
            .map((row) => ({
              educationType: row.educationType,
              institutionName: row.institutionName,
              degreeTitle: row.degreeTitle,
              completionYear: row.completionYear || null,
              details: row.details,
            })),
          courseId: draft.applicantType === "student" ? draft.courseId : "",
          preferredTiming:
            draft.applicantType === "student" ? draft.preferredTiming : "",
          qualification: draft.applicantType === "teacher" ? draft.qualification : "",
          experienceYears:
            draft.applicantType === "teacher" ? draft.experienceYears : "",
          specialization:
            draft.applicantType === "teacher" ? draft.specialization : "",
          languagesKnown:
            draft.applicantType === "teacher" ? draft.languagesKnown : [],
          photoPath:
            photoItems.find((i) => i.status === "uploaded")?.path || "",
          cvPath:
            draft.applicantType === "teacher"
              ? cvItems.find((i) => i.status === "uploaded")?.path || ""
              : "",
          certificatePaths: certificateItems
            .filter((i) => i.status === "uploaded" && i.path)
            .map((i) => i.path as string),
          password,
          confirmPassword,
          message: draft.message,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success || !data.application) {
        if (data.fieldErrors && typeof data.fieldErrors === "object") {
          setErrors(data.fieldErrors);
          const keys = Object.keys(data.fieldErrors);
          if (keys.some((k) => ["fullName", "email", "phone", "country", "age", "guardianName", "guardianPhone"].includes(k))) {
            updateDraft("step", 1);
          } else if (keys.some((k) => ["qualification", "experienceYears", "specialization", "languagesKnown"].includes(k))) {
            updateDraft("step", 2);
          } else if (keys.some((k) => ["courseId", "preferredTiming", "password", "confirmPassword"].includes(k))) {
            updateDraft("step", 3);
          }
          setTimeout(() => focusFirstError(data.fieldErrors), 80);
        }
        const translated =
          typeof data.code === "string" && copy.serverErrors[data.code]
            ? copy.serverErrors[data.code]
            : null;
        setBannerError(translated || data.error || copy.errors.submitFailed);
        return;
      }

      // Clear local draft cleanly on success
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setPassword("");
      setConfirmPassword("");
      setSubmitted(data.application as SubmittedApplication);
      formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      setBannerError(copy.errors.submitFailed);
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div ref={formTopRef}>
        <AdmissionSuccess application={submitted} copy={copy} isRTL={isRTL} />
      </div>
    );
  }

  const stepsMeta = [
    { number: 1, label: copy.steps.personal, icon: User },
    { number: 2, label: copy.steps.education, icon: GraduationCap },
    { number: 3, label: copy.steps.courseAccount, icon: BookOpen },
    { number: 4, label: copy.steps.review, icon: CheckCircle2 },
  ];

  const selectedCourse = courses.find((c) => c.id === draft.courseId) || null;
  const textAlign = isRTL ? "text-right" : "text-left";
  const inputBase =
    "w-full min-h-[52px] px-4 py-3 rounded-xl border bg-[var(--background)] text-[var(--text-primary)] text-base focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 transition-colors";
  const inputNormal = "border-[var(--border)] focus:border-[var(--primary)]";
  const inputError = "border-red-500 focus:border-red-500";

  return (
    <div
      ref={formTopRef}
      dir={isRTL ? "rtl" : "ltr"}
      className="bg-[var(--background-card)] rounded-3xl p-5 sm:p-8 md:p-10 shadow-xl border border-[var(--border)] space-y-6"
    >
      {/* Top Role Switcher: Student vs Teacher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(["student", "teacher"] as ApplicantType[]).map((role) => {
          const active = draft.applicantType === role;
          const Icon = role === "student" ? User : GraduationCap;
          return (
            <button
              key={role}
              type="button"
              onClick={() => {
                updateDraft("applicantType", role);
                setErrors({});
                setBannerError("");
              }}
              className={`min-h-[68px] p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 ${textAlign} ${
                active
                  ? "border-[var(--primary)] bg-[var(--primary)] text-white shadow-md"
                  : "border-[var(--border)] bg-[var(--background-green)]/70 text-[var(--text-primary)] hover:border-[var(--primary)]/50"
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  active ? "bg-white/20 text-[var(--gold-light)]" : "bg-[var(--primary)]/10 text-[var(--primary)]"
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-base leading-tight">
                  {role === "student" ? copy.studentTab : copy.teacherTab}
                </p>
                <p
                  className={`text-xs mt-0.5 line-clamp-2 ${
                    active ? "text-white/85" : "text-[var(--text-secondary)]"
                  }`}
                >
                  {role === "student" ? copy.studentHint : copy.teacherHint}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Progress Bar & Step Counter */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-bold text-[var(--primary)]">
            {copy.stepOf(draft.step, 4)}
          </span>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
              {copy.draftSaved}
            </span>
            {confirmClearOpen ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs">
                <span className="text-red-700 dark:text-red-200 font-medium">
                  {copy.actions.clearConfirm}
                </span>
                <button
                  type="button"
                  onClick={handleClearForm}
                  className="font-bold text-red-700 dark:text-red-300 hover:underline"
                >
                  {copy.actions.clearForm}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(false)}
                  className="font-medium text-[var(--text-muted)] hover:underline"
                >
                  ×
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-red-600 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {copy.actions.clearForm}
              </button>
            )}
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-[var(--border-light)] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[var(--primary)] to-[var(--gold)] transition-all duration-300"
            style={{ width: `${(draft.step / 4) * 100}%` }}
          />
        </div>

        <div className="grid grid-cols-4 gap-2">
          {stepsMeta.map((meta) => {
            const Icon = meta.icon;
            const isActive = draft.step === meta.number;
            const isDone = draft.step > meta.number;
            return (
              <button
                key={meta.number}
                type="button"
                onClick={() => {
                  if (meta.number <= draft.step) goToStep(meta.number);
                }}
                disabled={meta.number > draft.step}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[var(--background-green)] text-[var(--primary)] border border-[var(--primary)]/40"
                    : isDone
                      ? "text-emerald-700 hover:bg-[var(--background-green)]/60"
                      : "text-[var(--text-muted)] opacity-70 cursor-default"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Banner */}
      {bannerError && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-200 flex items-center gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{bannerError}</span>
        </div>
      )}

      {/* Wizard Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* ================= STEP 1: PERSONAL ================= */}
        {draft.step === 1 && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <User className="w-5 h-5 text-[var(--primary)]" />
              {copy.steps.personal}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="admission-fullName"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                >
                  {copy.fields.fullName} <span className="text-red-500">*</span>
                </label>
                <input
                  id="admission-fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  value={draft.fullName}
                  onChange={(e) => updateDraft("fullName", e.target.value)}
                  placeholder={copy.fields.fullNamePlaceholder}
                  className={`${inputBase} ${errors.fullName ? inputError : inputNormal}`}
                />
                {errors.fullName && (
                  <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admission-email"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                >
                  {copy.fields.email} <span className="text-red-500">*</span>
                </label>
                <input
                  id="admission-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  dir="ltr"
                  value={draft.email}
                  onChange={(e) => updateDraft("email", e.target.value)}
                  placeholder={copy.fields.emailPlaceholder}
                  className={`${inputBase} ${errors.email ? inputError : inputNormal}`}
                />
                {errors.email && (
                  <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.email}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="admission-phone"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                >
                  {copy.fields.phone} <span className="text-red-500">*</span>
                </label>
                <PhoneInput
                  id="admission-phone"
                  countryCode={draft.countryCode}
                  phone={draft.phone}
                  onCountryCodeChange={(code) => updateDraft("countryCode", code)}
                  onPhoneChange={(val) => updateDraft("phone", val)}
                  searchPlaceholder={copy.fields.searchCountry}
                  hasError={Boolean(errors.phone)}
                />
                {errors.phone && (
                  <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.phone}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admission-country"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                >
                  {copy.fields.country} <span className="text-red-500">*</span>
                </label>
                <CountrySelect
                  id="admission-country"
                  value={draft.country}
                  onChange={(c) => {
                    updateDraft("country", c.name);
                    if (!draft.phone) {
                      updateDraft("countryCode", c.dialCode);
                    }
                  }}
                  placeholder={copy.fields.country}
                  searchPlaceholder={copy.fields.searchCountry}
                  emptyLabel={copy.fields.noCountryFound}
                  isRTL={isRTL}
                  hasError={Boolean(errors.country)}
                />
                {errors.country && (
                  <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.country}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admission-city"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                >
                  {copy.fields.city}{" "}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    ({copy.optional})
                  </span>
                </label>
                <input
                  id="admission-city"
                  name="city"
                  type="text"
                  autoComplete="address-level2"
                  value={draft.city}
                  onChange={(e) => updateDraft("city", e.target.value)}
                  placeholder={copy.fields.cityPlaceholder}
                  className={`${inputBase} ${inputNormal}`}
                />
              </div>

              <div className={draft.applicantType === "student" ? "" : "sm:col-span-2"}>
                <label
                  htmlFor="admission-address"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                >
                  {copy.fields.address}{" "}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    ({copy.optional})
                  </span>
                </label>
                <input
                  id="admission-address"
                  name="fullAddress"
                  type="text"
                  autoComplete="street-address"
                  value={draft.fullAddress}
                  onChange={(e) => updateDraft("fullAddress", e.target.value)}
                  placeholder={copy.fields.addressPlaceholder}
                  className={`${inputBase} ${inputNormal}`}
                />
              </div>

              {draft.applicantType === "student" && (
                <div>
                  <label
                    htmlFor="admission-age"
                    className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                  >
                    {copy.fields.age} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="admission-age"
                    name="age"
                    type="number"
                    inputMode="numeric"
                    min={3}
                    max={120}
                    value={draft.age}
                    onChange={(e) => updateDraft("age", e.target.value)}
                    placeholder={copy.fields.agePlaceholder}
                    className={`${inputBase} ${errors.age ? inputError : inputNormal}`}
                  />
                  {errors.age && (
                    <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.age}</p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="admission-language"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                >
                  {copy.fields.preferredLanguage}
                </label>
                <select
                  id="admission-language"
                  name="preferredLanguage"
                  value={draft.preferredLanguage}
                  onChange={(e) =>
                    updateDraft("preferredLanguage", e.target.value as "en" | "ar" | "ur")
                  }
                  className={`${inputBase} ${inputNormal}`}
                >
                  <option value="en">{copy.languages.en}</option>
                  <option value="ur">{copy.languages.ur}</option>
                  <option value="ar">{copy.languages.ar}</option>
                </select>
              </div>
            </div>

            {/* Guardian Details (required for under 18 students) */}
            {isMinor && (
              <div className="rounded-2xl border-2 border-[var(--gold)]/60 bg-[var(--gold-light)]/50 p-5 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[var(--primary-dark)]">
                    {copy.fields.guardianHeading}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {copy.fields.guardianNote}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="admission-guardianName"
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                    >
                      {copy.fields.guardianName} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="admission-guardianName"
                      type="text"
                      value={draft.guardianName}
                      onChange={(e) => updateDraft("guardianName", e.target.value)}
                      placeholder={copy.fields.guardianNamePlaceholder}
                      className={`${inputBase} ${errors.guardianName ? inputError : inputNormal}`}
                    />
                    {errors.guardianName && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {errors.guardianName}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="admission-guardianRelation"
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                    >
                      {copy.fields.guardianRelation}{" "}
                      <span className="text-xs font-normal text-[var(--text-muted)]">
                        ({copy.optional})
                      </span>
                    </label>
                    <input
                      id="admission-guardianRelation"
                      type="text"
                      value={draft.guardianRelation}
                      onChange={(e) => updateDraft("guardianRelation", e.target.value)}
                      placeholder={copy.fields.guardianRelationPlaceholder}
                      className={`${inputBase} ${inputNormal}`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admission-guardianPhone"
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                    >
                      {copy.fields.guardianPhone} <span className="text-red-500">*</span>
                    </label>
                    <PhoneInput
                      id="admission-guardianPhone"
                      countryCode={draft.countryCode}
                      phone={draft.guardianPhone}
                      onCountryCodeChange={(code) => updateDraft("countryCode", code)}
                      onPhoneChange={(val) => updateDraft("guardianPhone", val)}
                      searchPlaceholder={copy.fields.searchCountry}
                      autoComplete="off"
                      hasError={Boolean(errors.guardianPhone)}
                    />
                    {errors.guardianPhone && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {errors.guardianPhone}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Optional Profile Photo */}
            <div className="pt-2 border-t border-[var(--border)]">
              <FileUploader
                id="admission-photo"
                label={copy.fields.photo}
                hint={copy.fields.photoHint}
                kind="photo"
                accept="image/jpeg,image/png"
                items={photoItems}
                onFilesSelected={handlePhotoFiles}
                onRetry={(id) => {
                  const found = photoItems.find((i) => i.id === id);
                  if (found?.file) {
                    void uploadFileToServer(id, found.file, "photo", setPhotoItems);
                  }
                }}
                onRemove={(id) => setPhotoItems((prev) => prev.filter((i) => i.id !== id))}
                copy={copy}
                badgeLabel={copy.optional}
              />
            </div>
          </div>
        )}

        {/* ================= STEP 2: EDUCATION ================= */}
        {draft.step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[var(--primary)]" />
                {copy.fields.educationHeading}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                {copy.fields.educationNote}
              </p>
            </div>

            {/* Teacher-only core profile fields */}
            {draft.applicantType === "teacher" && (
              <div className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--background-green)]/50 p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="admission-qualification"
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                    >
                      {copy.fields.qualification} <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="admission-qualification"
                      value={draft.qualification}
                      onChange={(e) => updateDraft("qualification", e.target.value)}
                      className={`${inputBase} ${errors.qualification ? inputError : inputNormal}`}
                    >
                      <option value="">{copy.fields.selectQualification}</option>
                      {QUALIFICATION_OPTIONS.map((q) => (
                        <option key={q} value={q}>{q}</option>
                      ))}
                    </select>
                    {errors.qualification && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {errors.qualification}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="admission-experience"
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                    >
                      {copy.fields.experience} <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="admission-experience"
                      value={draft.experienceYears}
                      onChange={(e) => updateDraft("experienceYears", e.target.value)}
                      className={`${inputBase} ${errors.experienceYears ? inputError : inputNormal}`}
                    >
                      <option value="">{copy.fields.selectExperience}</option>
                      {EXPERIENCE_OPTIONS.map((exp) => (
                        <option key={exp} value={exp}>{exp}</option>
                      ))}
                    </select>
                    {errors.experienceYears && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {errors.experienceYears}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admission-specialization"
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                    >
                      {copy.fields.specialization} <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="admission-specialization"
                      value={draft.specialization}
                      onChange={(e) => updateDraft("specialization", e.target.value)}
                      className={`${inputBase} ${errors.specialization ? inputError : inputNormal}`}
                    >
                      <option value="">{copy.fields.selectSpecialization}</option>
                      {SPECIALIZATION_OPTIONS.map((sp) => (
                        <option key={sp} value={sp}>{sp}</option>
                      ))}
                    </select>
                    {errors.specialization && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {errors.specialization}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2" id="admission-languages" tabIndex={-1}>
                    <span className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                      {copy.fields.languagesKnown} <span className="text-red-500">*</span>
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {TEACHING_LANGUAGES.map((langName) => {
                        const checked = draft.languagesKnown.includes(langName);
                        return (
                          <button
                            key={langName}
                            type="button"
                            onClick={() => toggleLanguageKnown(langName)}
                            className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                              checked
                                ? "bg-[var(--primary)] border-[var(--primary)] text-white"
                                : "bg-[var(--background)] border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--primary)]"
                            }`}
                          >
                            {langName}
                          </button>
                        );
                      })}
                    </div>
                    {errors.languagesKnown && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {errors.languagesKnown}
                      </p>
                    )}
                  </div>
                </div>

                <FileUploader
                  id="admission-cv"
                  label={copy.fields.cv}
                  hint={copy.fields.cvHint}
                  kind="document"
                  accept="application/pdf,image/jpeg,image/png"
                  items={cvItems}
                  onFilesSelected={handleCvFiles}
                  onRetry={(id) => {
                    const found = cvItems.find((i) => i.id === id);
                    if (found?.file) {
                      void uploadFileToServer(id, found.file, "document", setCvItems);
                    }
                  }}
                  onRemove={(id) => setCvItems((prev) => prev.filter((i) => i.id !== id))}
                  copy={copy}
                  badgeLabel={copy.optional}
                />
              </div>
            )}

            {/* Optional Previous Education Entries */}
            <div className="space-y-4">
              {draft.education.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeEducationRow(entry.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {copy.actions.remove}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                        {copy.fields.educationType}
                      </label>
                      <select
                        value={entry.educationType}
                        onChange={(e) =>
                          updateEducationRow(entry.id, {
                            educationType: e.target.value as "general" | "islamic",
                          })
                        }
                        className={`${inputBase} ${inputNormal}`}
                      >
                        <option value="general">{copy.fields.eduGeneral}</option>
                        <option value="islamic">{copy.fields.eduIslamic}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                        {copy.fields.completionYear}
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1950}
                        max={2035}
                        value={entry.completionYear}
                        onChange={(e) =>
                          updateEducationRow(entry.id, { completionYear: e.target.value })
                        }
                        placeholder="2024"
                        className={`${inputBase} ${inputNormal}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                        {copy.fields.institutionName}
                      </label>
                      <input
                        type="text"
                        value={entry.institutionName}
                        onChange={(e) =>
                          updateEducationRow(entry.id, { institutionName: e.target.value })
                        }
                        placeholder={copy.fields.institutionPlaceholder}
                        className={`${inputBase} ${inputNormal}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                        {copy.fields.degreeTitle}
                      </label>
                      <input
                        type="text"
                        value={entry.degreeTitle}
                        onChange={(e) =>
                          updateEducationRow(entry.id, { degreeTitle: e.target.value })
                        }
                        placeholder={copy.fields.degreePlaceholder}
                        className={`${inputBase} ${inputNormal}`}
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addEducationRow}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-dashed border-[var(--primary)]/60 text-[var(--primary)] font-semibold text-sm inline-flex items-center gap-2 hover:bg-[var(--background-green)] transition-colors"
              >
                <Plus className="w-4 h-4" />
                {copy.actions.addEducation}
              </button>
            </div>

            {/* Optional Certificates */}
            <div className="pt-4 border-t border-[var(--border)]">
              <FileUploader
                id="admission-certificates"
                label={copy.fields.certificates}
                hint={copy.fields.certificatesHint}
                kind="document"
                accept="application/pdf,image/jpeg,image/png"
                multiple
                items={certificateItems}
                onFilesSelected={handleCertificateFiles}
                onRetry={(id) => {
                  const found = certificateItems.find((i) => i.id === id);
                  if (found?.file) {
                    void uploadFileToServer(id, found.file, "document", setCertificateItems);
                  }
                }}
                onRemove={(id) =>
                  setCertificateItems((prev) => prev.filter((i) => i.id !== id))
                }
                copy={copy}
                badgeLabel={copy.optional}
              />
            </div>
          </div>
        )}

        {/* ================= STEP 3: COURSE & ACCOUNT ================= */}
        {draft.step === 3 && (
          <div className="space-y-6">
            {draft.applicantType === "student" ? (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[var(--primary)]" />
                  {copy.fields.courseHeading}
                </h2>

                {preselectedCourseNotice && selectedCourse && (
                  <div className="rounded-xl bg-[var(--background-green)] border border-[var(--primary)]/30 px-4 py-2.5 text-sm text-[var(--primary-dark)] font-medium">
                    {copy.fields.coursePreselected}:{" "}
                    <strong>{getCourseDisplayTitle(selectedCourse)}</strong>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admission-courseId"
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                    >
                      {copy.fields.course} <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="admission-courseId"
                      value={draft.courseId}
                      onChange={(e) => updateDraft("courseId", e.target.value)}
                      className={`${inputBase} ${errors.courseId ? inputError : inputNormal}`}
                    >
                      <option value="">{copy.fields.selectCourse}</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {getCourseDisplayTitle(course)} ({course.level})
                        </option>
                      ))}
                    </select>
                    {errors.courseId && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {errors.courseId}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admission-timing"
                      className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
                    >
                      {copy.fields.timing} <span className="text-red-500">*</span>
                    </label>
                    <div
                      id="admission-timing"
                      tabIndex={-1}
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                    >
                      {TIMING_OPTIONS.map((option) => {
                        const selected = draft.preferredTiming === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => updateDraft("preferredTiming", option)}
                            className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                              selected
                                ? "bg-[var(--primary)] border-[var(--primary)] text-white"
                                : "bg-[var(--background)] border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--primary)]"
                            }`}
                          >
                            {copy.fields.timingOptions[option]}
                          </button>
                        );
                      })}
                    </div>
                    {errors.preferredTiming && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {errors.preferredTiming}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--gold)]/50 bg-[var(--gold-light)]/60 px-4 py-3 text-sm text-[var(--primary-dark)] flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[var(--gold-dark)] shrink-0 mt-0.5" />
                <span>{copy.fields.teacherApprovalNote}</span>
              </div>
            )}

            {/* Account creation */}
            <div className="pt-4 border-t border-[var(--border)] space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[var(--primary)]" />
                  {copy.fields.accountHeading}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {copy.fields.accountNote}
                </p>
              </div>

              <PasswordField
                password={password}
                confirmPassword={confirmPassword}
                onPasswordChange={(val) => {
                  setPassword(val);
                  setErrors((prev) => {
                    if (!prev.password) return prev;
                    const next = { ...prev };
                    delete next.password;
                    return next;
                  });
                }}
                onConfirmPasswordChange={(val) => {
                  setConfirmPassword(val);
                  setErrors((prev) => {
                    if (!prev.confirmPassword) return prev;
                    const next = { ...prev };
                    delete next.confirmPassword;
                    return next;
                  });
                }}
                copy={copy}
                isRTL={isRTL}
                passwordError={errors.password}
                confirmError={errors.confirmPassword}
              />
            </div>

            {/* Optional Additional Notes (correctly bound to draft.message) */}
            <div className="pt-2">
              <label
                htmlFor="admission-message"
                className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
              >
                {copy.fields.message}{" "}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  ({copy.optional})
                </span>
              </label>
              <textarea
                id="admission-message"
                name="message"
                rows={3}
                value={draft.message}
                onChange={(e) => updateDraft("message", e.target.value)}
                placeholder={copy.fields.messagePlaceholder}
                className={`${inputBase} ${inputNormal} min-h-[100px] resize-y`}
              />
            </div>
          </div>
        )}

        {/* ================= STEP 4: REVIEW & SUBMIT ================= */}
        {draft.step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                {copy.review.heading}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {copy.review.subheading}
              </p>
            </div>

            {/* Personal summary */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-[var(--primary)] text-sm uppercase tracking-wide">
                  {copy.review.personalSection}
                </h3>
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {copy.actions.edit}
                </button>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div><dt className="text-[var(--text-muted)]">{copy.fields.fullName}</dt><dd className="font-medium text-[var(--text-primary)]">{draft.fullName}</dd></div>
                <div><dt className="text-[var(--text-muted)]">{copy.fields.email}</dt><dd className="font-medium text-[var(--text-primary)]" dir="ltr">{draft.email}</dd></div>
                <div><dt className="text-[var(--text-muted)]">{copy.fields.phone}</dt><dd className="font-medium text-[var(--text-primary)]" dir="ltr">{draft.countryCode} {draft.phone}</dd></div>
                <div><dt className="text-[var(--text-muted)]">{copy.fields.country}</dt><dd className="font-medium text-[var(--text-primary)]">{draft.country}{draft.city ? `, ${draft.city}` : ""}</dd></div>
                {draft.applicantType === "student" && (
                  <div><dt className="text-[var(--text-muted)]">{copy.fields.age}</dt><dd className="font-medium text-[var(--text-primary)]">{draft.age}</dd></div>
                )}
                {isMinor && (
                  <div className="sm:col-span-2">
                    <dt className="text-[var(--text-muted)]">{copy.fields.guardianHeading}</dt>
                    <dd className="font-medium text-[var(--text-primary)]">
                      {draft.guardianName} {draft.guardianRelation ? `(${draft.guardianRelation})` : ""} — <span dir="ltr">{draft.guardianPhone}</span>
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Education & Documents summary */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-[var(--primary)] text-sm uppercase tracking-wide">
                  {draft.applicantType === "teacher"
                    ? copy.review.teacherSection
                    : copy.review.educationSection}
                </h3>
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {copy.actions.edit}
                </button>
              </div>
              {draft.applicantType === "teacher" && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  <div><dt className="text-[var(--text-muted)]">{copy.fields.qualification}</dt><dd className="font-medium">{draft.qualification}</dd></div>
                  <div><dt className="text-[var(--text-muted)]">{copy.fields.experience}</dt><dd className="font-medium">{draft.experienceYears}</dd></div>
                  <div><dt className="text-[var(--text-muted)]">{copy.fields.specialization}</dt><dd className="font-medium">{draft.specialization}</dd></div>
                  <div><dt className="text-[var(--text-muted)]">{copy.fields.languagesKnown}</dt><dd className="font-medium">{draft.languagesKnown.join(", ")}</dd></div>
                </dl>
              )}
              <p className="text-sm text-[var(--text-secondary)]">
                {draft.education.filter((e) => e.institutionName).length > 0
                  ? draft.education
                      .filter((e) => e.institutionName)
                      .map((e) => `${e.institutionName}${e.degreeTitle ? ` (${e.degreeTitle})` : ""}`)
                      .join(" • ")
                  : copy.review.noEducation}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {[...photoItems, ...cvItems, ...certificateItems].filter(
                  (i) => i.status === "uploaded"
                ).length > 0
                  ? [...photoItems, ...cvItems, ...certificateItems]
                      .filter((i) => i.status === "uploaded")
                      .map((i) => i.fileName)
                      .join(", ")
                  : copy.review.noFiles}
              </p>
            </div>

            {/* Course / Account summary */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-[var(--primary)] text-sm uppercase tracking-wide">
                  {draft.applicantType === "student"
                    ? copy.review.courseSection
                    : copy.review.accountSection}
                </h3>
                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {copy.actions.edit}
                </button>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                {draft.applicantType === "student" && (
                  <>
                    <div>
                      <dt className="text-[var(--text-muted)]">{copy.fields.course}</dt>
                      <dd className="font-medium">
                        {selectedCourse ? getCourseDisplayTitle(selectedCourse) : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-muted)]">{copy.fields.timing}</dt>
                      <dd className="font-medium">
                        {draft.preferredTiming
                          ? copy.fields.timingOptions[draft.preferredTiming]
                          : "—"}
                      </dd>
                    </div>
                  </>
                )}
                <div>
                  <dt className="text-[var(--text-muted)]">{copy.fields.password}</dt>
                  <dd className="font-medium text-emerald-700">{copy.review.passwordHidden}</dd>
                </div>
                {draft.message && (
                  <div className="sm:col-span-2">
                    <dt className="text-[var(--text-muted)]">{copy.fields.message}</dt>
                    <dd className="font-medium">{draft.message}</dd>
                  </div>
                )}
              </dl>
            </div>

            <TurnstileWidget onToken={setCaptchaToken} />
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="pt-4 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {draft.step > 1 ? (
            <button
              type="button"
              onClick={() => goToStep(draft.step - 1)}
              className="min-h-[52px] px-6 py-3 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] text-[var(--text-primary)] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ChevronLeft className={`w-5 h-5 ${isRTL ? "rotate-180" : ""}`} />
              {copy.actions.back}
            </button>
          ) : (
            <span className="hidden sm:block" />
          )}

          {draft.step < 4 ? (
            <button
              type="button"
              onClick={() => goToStep(draft.step + 1)}
              className="min-h-[52px] px-8 py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white font-semibold inline-flex items-center justify-center gap-2 shadow-md transition-colors"
            >
              {copy.actions.next}
              <ChevronRight className={`w-5 h-5 ${isRTL ? "rotate-180" : ""}`} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[54px] px-8 py-3 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--primary-dark)] hover:from-[var(--primary-dark)] hover:to-[var(--primary)] text-white font-bold inline-flex items-center justify-center gap-2 shadow-lg disabled:opacity-60 disabled:cursor-not-allowed transition-all"
            >
              {isSubmitting ? (
                <>
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  {copy.actions.submitting}
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  {copy.actions.submit}
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
