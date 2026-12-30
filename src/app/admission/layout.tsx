import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admission Application | Al-Itqan Institute for Islamic & Arabic Studies",
  description:
    "Apply online as a student or teacher at Al-Itqan Institute for Islamic & Arabic Studies. Structured Quran, Arabic, Fiqh, and Hadith programs with English, Urdu, and Arabic support.",
  alternates: {
    canonical: "https://itqaninstitute.com/admission/",
    languages: {
      "en-US": "https://itqaninstitute.com/admission/",
      "ar-SA": "https://itqaninstitute.com/admission/?lang=ar",
      "ur-PK": "https://itqaninstitute.com/admission/?lang=ur",
    },
  },
  openGraph: {
    type: "website",
    url: "https://itqaninstitute.com/admission/",
    title: "Admission Application | Al-Itqan Institute for Islamic & Arabic Studies",
    description:
      "Complete your student or teacher admission application in 4 easy steps. English, Urdu, and Arabic supported.",
    siteName: "Al-Itqan Institute for Islamic & Arabic Studies",
  },
};

export default function AdmissionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
