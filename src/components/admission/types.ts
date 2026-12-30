export type ApplicantType = "student" | "teacher";

export interface EducationDraftItem {
  id: string;
  educationType: "general" | "islamic";
  institutionName: string;
  degreeTitle: string;
  completionYear: string;
  details: string;
}

export interface UploadedFileItem {
  id: string;
  fileName: string;
  size: number;
  kind: "photo" | "document";
  path?: string;
  status: "compressing" | "uploading" | "uploaded" | "error";
  progress: number;
  error?: string;
  previewUrl?: string;
  file?: File;
}

export interface CourseOption {
  id: string;
  slug: string;
  title: string;
  level: string;
  category?: string;
}

/**
 * Text-only draft stored in localStorage.
 * NEVER stores passwords or uploaded files.
 */
export interface AdmissionDraft {
  idempotencyKey: string;
  applicantType: ApplicantType;
  step: number;
  fullName: string;
  email: string;
  countryCode: string;
  phone: string;
  country: string;
  city: string;
  fullAddress: string;
  age: string;
  preferredLanguage: "en" | "ar" | "ur";
  guardianName: string;
  guardianPhone: string;
  guardianRelation: string;
  education: EducationDraftItem[];
  courseId: string;
  preferredTiming: "morning" | "afternoon" | "evening" | "flexible" | "";
  qualification: string;
  experienceYears: string;
  specialization: string;
  languagesKnown: string[];
  message: string;
}

export interface SubmittedApplication {
  applicationNumber: string;
  status: string;
  applicantType: ApplicantType;
  email: string;
  submittedAt: string;
}
