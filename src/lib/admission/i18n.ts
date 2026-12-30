import type { Language } from "@/context/language-context";

export interface AdmissionCopy {
  badge: string;
  title: string;
  subtitle: string;
  bismillah: string;
  studentTab: string;
  teacherTab: string;
  studentHint: string;
  teacherHint: string;
  stepOf: (step: number, total: number) => string;
  steps: {
    personal: string;
    education: string;
    courseAccount: string;
    review: string;
  };
  actions: {
    back: string;
    next: string;
    submit: string;
    submitting: string;
    clearForm: string;
    clearConfirm: string;
    addEducation: string;
    remove: string;
    retryUpload: string;
    edit: string;
    goToLogin: string;
    backHome: string;
  };
  draftSaved: string;
  optional: string;
  required: string;
  fields: {
    fullName: string;
    fullNamePlaceholder: string;
    email: string;
    emailPlaceholder: string;
    phone: string;
    countryCode: string;
    country: string;
    searchCountry: string;
    noCountryFound: string;
    city: string;
    cityPlaceholder: string;
    address: string;
    addressPlaceholder: string;
    age: string;
    agePlaceholder: string;
    preferredLanguage: string;
    photo: string;
    photoHint: string;
    guardianHeading: string;
    guardianNote: string;
    guardianName: string;
    guardianNamePlaceholder: string;
    guardianPhone: string;
    guardianRelation: string;
    guardianRelationPlaceholder: string;
    educationHeading: string;
    educationNote: string;
    educationType: string;
    eduGeneral: string;
    eduIslamic: string;
    institutionName: string;
    institutionPlaceholder: string;
    degreeTitle: string;
    degreePlaceholder: string;
    completionYear: string;
    certificates: string;
    certificatesHint: string;
    cv: string;
    cvHint: string;
    qualification: string;
    selectQualification: string;
    experience: string;
    selectExperience: string;
    specialization: string;
    selectSpecialization: string;
    languagesKnown: string;
    courseHeading: string;
    course: string;
    selectCourse: string;
    coursePreselected: string;
    timing: string;
    selectTiming: string;
    timingOptions: {
      morning: string;
      afternoon: string;
      evening: string;
      flexible: string;
    };
    message: string;
    messagePlaceholder: string;
    accountHeading: string;
    accountNote: string;
    password: string;
    passwordPlaceholder: string;
    confirmPassword: string;
    confirmPasswordPlaceholder: string;
    showPassword: string;
    hidePassword: string;
    teacherApprovalNote: string;
  };
  passwordRules: {
    title: string;
    length: string;
    uppercase: string;
    lowercase: string;
    number: string;
    match: string;
  };
  review: {
    heading: string;
    subheading: string;
    personalSection: string;
    educationSection: string;
    courseSection: string;
    teacherSection: string;
    accountSection: string;
    noEducation: string;
    noFiles: string;
    passwordHidden: string;
  };
  upload: {
    compressing: string;
    uploading: string;
    uploaded: string;
    failed: string;
    chooseFile: string;
    addAnother: string;
    photoLimit: string;
    docLimit: string;
  };
  errors: {
    required: string;
    invalidEmail: string;
    invalidPhone: string;
    invalidAge: string;
    guardianRequired: string;
    passwordWeak: string;
    passwordMismatch: string;
    courseRequired: string;
    timingRequired: string;
    qualificationRequired: string;
    experienceRequired: string;
    specializationRequired: string;
    languagesRequired: string;
    fixErrorsBanner: string;
    submitFailed: string;
  };
  serverErrors: Record<string, string>;
  success: {
    statusBadge: string;
    title: string;
    subtitle: string;
    appNumberLabel: string;
    copyNumber: string;
    copied: string;
    nextStepsTitle: string;
    step1: string;
    step2: string;
    step3: string;
    step4: string;
    replyTime: string;
    contactTitle: string;
  };
  languages: {
    en: string;
    ar: string;
    ur: string;
  };
}

const en: AdmissionCopy = {
  badge: "Admissions Open",
  title: "Admission Application",
  subtitle:
    "Apply to Al-Itqan Institute in four quick steps. Students and teachers are both welcome.",
  bismillah: "بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ",
  studentTab: "Apply as Student",
  teacherTab: "Apply as Teacher",
  studentHint: "Join a structured Quran, Arabic, Fiqh, or Hadith course",
  teacherHint: "Join our faculty (access is granted after admin review)",
  stepOf: (s, t) => `Step ${s} of ${t}`,
  steps: {
    personal: "Personal",
    education: "Education",
    courseAccount: "Course & Account",
    review: "Review & Submit",
  },
  actions: {
    back: "Back",
    next: "Next",
    submit: "Submit Application",
    submitting: "Submitting...",
    clearForm: "Clear form",
    clearConfirm: "Clear all saved draft fields? (Your chosen files will also be removed.)",
    addEducation: "Add education entry",
    remove: "Remove",
    retryUpload: "Retry upload",
    edit: "Edit",
    goToLogin: "Go to Login",
    backHome: "Back to Home",
  },
  draftSaved: "Draft saved automatically on this device",
  optional: "Optional",
  required: "Required",
  fields: {
    fullName: "Full Name",
    fullNamePlaceholder: "Your full legal name",
    email: "Email Address",
    emailPlaceholder: "you@example.com",
    phone: "Phone / WhatsApp Number",
    countryCode: "Code",
    country: "Country",
    searchCountry: "Search country or code...",
    noCountryFound: "No matching country found",
    city: "City",
    cityPlaceholder: "Your city",
    address: "Address",
    addressPlaceholder: "Street or area",
    age: "Age",
    agePlaceholder: "e.g. 22",
    preferredLanguage: "Preferred Language",
    photo: "Profile Photo",
    photoHint: "JPG or PNG, max 2 MB (automatically compressed on phones)",
    guardianHeading: "Parent / Guardian Details",
    guardianNote: "Required because the applicant is under 18",
    guardianName: "Guardian Full Name",
    guardianNamePlaceholder: "Parent or guardian name",
    guardianPhone: "Guardian Phone / WhatsApp",
    guardianRelation: "Relationship",
    guardianRelationPlaceholder: "e.g. Father, Mother, Uncle",
    educationHeading: "Education Background",
    educationNote: "You may skip this step if you prefer.",
    educationType: "Type",
    eduGeneral: "General / Academic",
    eduIslamic: "Islamic / Madrasa",
    institutionName: "School, University, or Madrasa",
    institutionPlaceholder: "Institution name",
    degreeTitle: "Degree / Class / Level",
    degreePlaceholder: "e.g. Bachelor's, Grade 10, Alimiyyah",
    completionYear: "Year",
    certificates: "Certificates / Documents",
    certificatesHint: "PDF, JPG, or PNG, max 5 MB each (stored privately)",
    cv: "CV / Resume",
    cvHint: "PDF, JPG, or PNG, max 5 MB (stored privately)",
    qualification: "Highest Qualification",
    selectQualification: "Select qualification",
    experience: "Teaching Experience",
    selectExperience: "Select experience",
    specialization: "Primary Specialization",
    selectSpecialization: "Select specialization",
    languagesKnown: "Teaching Languages",
    courseHeading: "Course Selection",
    course: "Course",
    selectCourse: "Select a course",
    coursePreselected: "Preselected from the course page you viewed",
    timing: "Preferred Class Timing",
    selectTiming: "Select timing",
    timingOptions: {
      morning: "Morning",
      afternoon: "Afternoon",
      evening: "Evening",
      flexible: "Flexible",
    },
    message: "Additional Notes",
    messagePlaceholder: "Share any goals, schedule preferences, or questions",
    accountHeading: "Create Your Account",
    accountNote:
      "Secured by Supabase Auth. Your password is never stored in our application tables.",
    password: "Password",
    passwordPlaceholder: "Create a strong password",
    confirmPassword: "Confirm Password",
    confirmPasswordPlaceholder: "Re-enter your password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    teacherApprovalNote:
      "Teacher accounts remain pending until an administrator reviews and approves your application.",
  },
  passwordRules: {
    title: "Password rules",
    length: "At least 8 characters",
    uppercase: "One uppercase letter (A–Z)",
    lowercase: "One lowercase letter (a–z)",
    number: "One number (0–9)",
    match: "Passwords match",
  },
  review: {
    heading: "Review Your Application",
    subheading: "Please check your details below before submitting.",
    personalSection: "Personal Information",
    educationSection: "Education & Documents",
    courseSection: "Course Selection",
    teacherSection: "Teaching Profile",
    accountSection: "Account",
    noEducation: "No education entries added",
    noFiles: "No files uploaded",
    passwordHidden: "Configured securely",
  },
  upload: {
    compressing: "Compressing photo...",
    uploading: "Uploading...",
    uploaded: "Uploaded privately",
    failed: "Upload failed — please retry",
    chooseFile: "Choose file",
    addAnother: "Add document",
    photoLimit: "JPG/PNG up to 2 MB",
    docLimit: "PDF/JPG/PNG up to 5 MB",
  },
  errors: {
    required: "This field is required.",
    invalidEmail: "Please enter a valid email address.",
    invalidPhone: "Please enter a valid phone number.",
    invalidAge: "Please enter an age between 3 and 120.",
    guardianRequired: "Required for applicants under 18.",
    passwordWeak: "Please meet all password rules above.",
    passwordMismatch: "Passwords do not match.",
    courseRequired: "Please choose a course.",
    timingRequired: "Please choose your preferred timing.",
    qualificationRequired: "Please select your qualification.",
    experienceRequired: "Please select your teaching experience.",
    specializationRequired: "Please select your specialization.",
    languagesRequired: "Select at least one language.",
    fixErrorsBanner: "Please fix the highlighted fields to continue.",
    submitFailed: "Could not submit your application. Your draft is saved — please retry.",
  },
  serverErrors: {
    RATE_LIMITED: "Too many attempts. Please wait a few minutes and try again.",
    SERVICE_UNAVAILABLE: "The admission service is temporarily unavailable. Please try again shortly.",
    INVALID_JSON: "Invalid submission format. Please refresh and try again.",
    VALIDATION_ERROR: "Please check the highlighted fields and try again.",
    CAPTCHA_FAILED: "Security verification failed. Please complete the check and retry.",
    INVALID_COURSE: "The selected course could not be found. Please choose a course again.",
    INVALID_FILE_REFERENCE: "One of your uploaded files could not be found. Please upload it again.",
    STORAGE_UNAVAILABLE: "File verification is temporarily unavailable. Please retry in a moment.",
    EMAIL_EXISTS: "An account with this email already exists. Please sign in or use a different email.",
    AUTH_VALIDATION_ERROR: "Please check your email and password format and try again.",
    AUTH_CREATE_FAILED: "Could not create your account right now. Your draft is safe — please retry.",
    DATABASE_SCHEMA_OUTDATED: "The admission system is undergoing maintenance. Please try again later.",
    PROFILE_SAVE_FAILED: "Could not save your profile right now. Your draft is safe — please retry.",
    APPLICATION_SAVE_FAILED: "Could not save your application right now. Your draft is safe — please retry.",
    EDUCATION_SAVE_FAILED: "Could not save your education details. Please retry.",
    UNEXPECTED_ERROR: "Something went wrong while submitting. Your draft is safe — please retry.",
  },
  success: {
    statusBadge: "Application Received",
    title: "JazakAllahu Khair! Your Application Is Submitted",
    subtitle: "Keep your application number below for future reference.",
    appNumberLabel: "Application Number",
    copyNumber: "Copy",
    copied: "Copied",
    nextStepsTitle: "What Happens Next",
    step1: "We verify your email and submitted details.",
    step2: "Our academic team reviews your application (teachers require full approval before dashboard access).",
    step3: "We contact you on email or WhatsApp to confirm placement and schedule.",
    step4: "Once approved, sign in with the email and password you created.",
    replyTime: "Expected reply time: 24–48 hours.",
    contactTitle: "Need Help?",
  },
  languages: {
    en: "English",
    ar: "Arabic (العربية)",
    ur: "Urdu (اردو)",
  },
};

const ar: AdmissionCopy = {
  badge: "باب القبول مفتوح",
  title: "طلب الالتحاق",
  subtitle:
    "قدّم طلبك لمعهد الإتقان في أربع خطوات سهلة. نرحب بالطلاب والمعلمين.",
  bismillah: "بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ",
  studentTab: "التقديم كطالب",
  teacherTab: "التقديم كمعلم",
  studentHint: "انضم إلى مسار منظم في القرآن والعربية والفقه والحديث",
  teacherHint: "انضم إلى هيئة التدريس (تُمنح الصلاحية بعد موافقة الإدارة)",
  stepOf: (s, t) => `الخطوة ${s} من ${t}`,
  steps: {
    personal: "البيانات الشخصية",
    education: "التعليم",
    courseAccount: "الدورة والحساب",
    review: "المراجعة والإرسال",
  },
  actions: {
    back: "رجوع",
    next: "التالي",
    submit: "إرسال الطلب",
    submitting: "جارٍ الإرسال...",
    clearForm: "مسح النموذج",
    clearConfirm: "هل تريد مسح جميع البيانات المحفوظة مؤقتاً والملفات المختارة؟",
    addEducation: "إضافة مؤهل تعليمي",
    remove: "حذف",
    retryUpload: "إعادة الرفع",
    edit: "تعديل",
    goToLogin: "الذهاب إلى تسجيل الدخول",
    backHome: "العودة للرئيسية",
  },
  draftSaved: "يتم حفظ المسودة تلقائياً على جهازك (بدون كلمات المرور أو الملفات)",
  optional: "اختياري",
  required: "مطلوب",
  fields: {
    fullName: "الاسم الكامل",
    fullNamePlaceholder: "اكتب اسمك الكامل",
    email: "البريد الإلكتروني",
    emailPlaceholder: "you@example.com",
    phone: "رقم الهاتف / واتساب",
    countryCode: "الرمز",
    country: "الدولة",
    searchCountry: "ابحث عن الدولة أو الرمز...",
    noCountryFound: "لم يتم العثور على دولة مطابقة",
    city: "المدينة",
    cityPlaceholder: "اسم المدينة",
    address: "العنوان",
    addressPlaceholder: "الشارع أو الحي",
    age: "العمر",
    agePlaceholder: "مثال: 22",
    preferredLanguage: "اللغة المفضلة",
    photo: "الصورة الشخصية",
    photoHint: "JPG أو PNG بحد أقصى 2 ميجابايت (تُضغط تلقائياً)",
    guardianHeading: "بيانات ولي الأمر",
    guardianNote: "مطلوب لأن المتقدم أقل من 18 عاماً",
    guardianName: "اسم ولي الأمر",
    guardianNamePlaceholder: "اسم الأب أو الأم أو الولي",
    guardianPhone: "هاتف / واتساب ولي الأمر",
    guardianRelation: "صلة القرابة",
    guardianRelationPlaceholder: "مثال: أب، أم، عم",
    educationHeading: "الخلفية التعليمية",
    educationNote: "يمكنك تخطي هذه الخطوة إذا رغبت.",
    educationType: "نوع التعليم",
    eduGeneral: "عام / أكاديمي",
    eduIslamic: "إسلامي / شرعي",
    institutionName: "المدرسة أو الجامعة أو المعهد",
    institutionPlaceholder: "اسم المؤسسة التعليمية",
    degreeTitle: "الدرجة / الصف / المستوى",
    degreePlaceholder: "مثال: بكالوريوس، ثانوية، عالمية",
    completionYear: "السنة",
    certificates: "الشهادات / المستندات",
    certificatesHint: "PDF أو JPG أو PNG بحد أقصى 5 ميجابايت (محفوظة بخصوصية)",
    cv: "السيرة الذاتية",
    cvHint: "PDF أو JPG أو PNG بحد أقصى 5 ميجابايت (محفوظة بخصوصية)",
    qualification: "أعلى مؤهل علمي",
    selectQualification: "اختر المؤهل",
    experience: "سنوات الخبرة في التدريس",
    selectExperience: "اختر الخبرة",
    specialization: "التخصص الأساسي",
    selectSpecialization: "اختر التخصص",
    languagesKnown: "لغات التدريس",
    courseHeading: "اختيار الدورة",
    course: "الدورة",
    selectCourse: "اختر الدورة",
    coursePreselected: "تم اختيارها تلقائياً من صفحة الدورة",
    timing: "وقت الدراسة المفضل",
    selectTiming: "اختر الوقت",
    timingOptions: {
      morning: "صباحاً",
      afternoon: "ظهراً / عصراً",
      evening: "مساءً",
      flexible: "مرن",
    },
    message: "ملاحظات إضافية",
    messagePlaceholder: "اذكر أهدافك أو أوقاتك المناسبة أو أي استفسار",
    accountHeading: "إنشاء حسابك",
    accountNote:
      "محمي عبر Supabase Auth. لا يتم حفظ كلمة المرور في جداول التطبيق.",
    password: "كلمة المرور",
    passwordPlaceholder: "أنشئ كلمة مرور قوية",
    confirmPassword: "تأكيد كلمة المرور",
    confirmPasswordPlaceholder: "أعد إدخال كلمة المرور",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    teacherApprovalNote:
      "تبقى حسابات المعلمين قيد المراجعة حتى يوافق عليها مسؤول المعهد.",
  },
  passwordRules: {
    title: "شروط كلمة المرور",
    length: "8 أحرف على الأقل",
    uppercase: "حرف كبير واحد (A–Z)",
    lowercase: "حرف صغير واحد (a–z)",
    number: "رقم واحد (0–9)",
    match: "كلمتا المرور متطابقتان",
  },
  review: {
    heading: "مراجعة الطلب",
    subheading: "يرجى التأكد من صحة البيانات قبل الإرسال.",
    personalSection: "البيانات الشخصية",
    educationSection: "التعليم والمستندات",
    courseSection: "الدورة المختارة",
    teacherSection: "بيانات التدريس",
    accountSection: "الحساب",
    noEducation: "لم تتم إضافة مؤهلات تعليمية",
    noFiles: "لم يتم رفع ملفات",
    passwordHidden: "تم إعدادها بأمان",
  },
  upload: {
    compressing: "جارٍ ضغط الصورة...",
    uploading: "جارٍ الرفع...",
    uploaded: "تم الرفع بخصوصية",
    failed: "فشل الرفع — يرجى المحاولة مجدداً",
    chooseFile: "اختيار ملف",
    addAnother: "إضافة مستند",
    photoLimit: "JPG/PNG حتى 2 ميجابايت",
    docLimit: "PDF/JPG/PNG حتى 5 ميجابايت",
  },
  errors: {
    required: "هذا الحقل مطلوب.",
    invalidEmail: "يرجى إدخال بريد إلكتروني صحيح.",
    invalidPhone: "يرجى إدخال رقم هاتف صحيح.",
    invalidAge: "يرجى إدخال عمر بين 3 و120.",
    guardianRequired: "مطلوب لمن هم دون 18 عاماً.",
    passwordWeak: "يرجى استيفاء جميع شروط كلمة المرور.",
    passwordMismatch: "كلمتا المرور غير متطابقتين.",
    courseRequired: "يرجى اختيار الدورة.",
    timingRequired: "يرجى اختيار الوقت المفضل.",
    qualificationRequired: "يرجى اختيار المؤهل.",
    experienceRequired: "يرجى اختيار سنوات الخبرة.",
    specializationRequired: "يرجى اختيار التخصص.",
    languagesRequired: "اختر لغة واحدة على الأقل.",
    fixErrorsBanner: "يرجى تصحيح الحقول المحددة للمتابعة.",
    submitFailed: "تعذّر إرسال الطلب. بياناتك محفوظة — يرجى المحاولة مرة أخرى.",
  },
  serverErrors: {
    RATE_LIMITED: "محاولات كثيرة جداً. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.",
    SERVICE_UNAVAILABLE: "خدمة القبول غير متاحة مؤقتاً. يرجى المحاولة بعد قليل.",
    INVALID_JSON: "صيغة الطلب غير صالحة. يرجى تحديث الصفحة والمحاولة مجدداً.",
    VALIDATION_ERROR: "يرجى مراجعة الحقول المحددة والمحاولة مجدداً.",
    CAPTCHA_FAILED: "فشل التحقق الأمني. يرجى إكمال التحقق والمحاولة مجدداً.",
    INVALID_COURSE: "تعذّر العثور على الدورة المختارة. يرجى اختيارها مجدداً.",
    INVALID_FILE_REFERENCE: "تعذّر العثور على أحد الملفات المرفوعة. يرجى إعادة رفعه.",
    STORAGE_UNAVAILABLE: "خدمة التحقق من الملفات غير متاحة مؤقتاً. يرجى المحاولة بعد قليل.",
    EMAIL_EXISTS: "يوجد حساب مسجّل بهذا البريد الإلكتروني مسبقاً. يرجى تسجيل الدخول أو استخدام بريد آخر.",
    AUTH_VALIDATION_ERROR: "يرجى التحقق من صحة البريد الإلكتروني وكلمة المرور.",
    AUTH_CREATE_FAILED: "تعذّر إنشاء حسابك حالياً. مسودتك محفوظة — يرجى المحاولة مجدداً.",
    DATABASE_SCHEMA_OUTDATED: "نظام القبول قيد الصيانة حالياً. يرجى المحاولة لاحقاً.",
    PROFILE_SAVE_FAILED: "تعذّر حفظ ملفك الشخصي حالياً. مسودتك محفوظة — يرجى المحاولة مجدداً.",
    APPLICATION_SAVE_FAILED: "تعذّر حفظ طلبك حالياً. مسودتك محفوظة — يرجى المحاولة مجدداً.",
    EDUCATION_SAVE_FAILED: "تعذّر حفظ المؤهلات التعليمية. يرجى المحاولة مجدداً.",
    UNEXPECTED_ERROR: "حدث خطأ غير متوقع أثناء الإرسال. مسودتك محفوظة — يرجى المحاولة مجدداً.",
  },
  success: {
    statusBadge: "تم استلام الطلب",
    title: "جزاكم الله خيراً! تم إرسال طلبك بنجاح",
    subtitle: "احتفظ برقم الطلب أدناه للمراجعة مستقبلاً.",
    appNumberLabel: "رقم الطلب",
    copyNumber: "نسخ",
    copied: "تم النسخ",
    nextStepsTitle: "الخطوات القادمة",
    step1: "نتحقق من البريد الإلكتروني والبيانات المرسلة.",
    step2: "يراجع الفريق الأكاديمي طلبك (حسابات المعلمين تحتاج موافقة قبل الدخول).",
    step3: "نتواصل معك عبر البريد الإلكتروني أو واتساب لتأكيد القبول والجدول.",
    step4: "بعد الموافقة يمكنك تسجيل الدخول بالبريد وكلمة المرور.",
    replyTime: "مدة الرد المتوقعة: 24–48 ساعة.",
    contactTitle: "هل تحتاج مساعدة؟",
  },
  languages: {
    en: "English",
    ar: "العربية",
    ur: "اردو",
  },
};

const ur: AdmissionCopy = {
  badge: "داخلے جاری ہیں",
  title: "داخلہ درخواست فارم",
  subtitle:
    "صرف چار آسان مراحل میں الاتقان انسٹیٹیوٹ میں درخواست جمع کرائیں۔ طلبہ اور اساتذہ دونوں خوش آمدید۔",
  bismillah: "بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ",
  studentTab: "بطور طالب علم درخواست دیں",
  teacherTab: "بطور استاد درخواست دیں",
  studentHint: "قرآن، عربی، فقہ یا حدیث کے منظم کورسز میں شامل ہوں",
  teacherHint: "تدریسی عملے میں شامل ہوں (رسائی ایڈمن منظوری کے بعد ملے گی)",
  stepOf: (s, t) => `مرحلہ ${s} از ${t}`,
  steps: {
    personal: "ذاتی معلومات",
    education: "تعلیم",
    courseAccount: "کورس اور اکاؤنٹ",
    review: "جائزہ اور جمع کرائیں",
  },
  actions: {
    back: "پیچھے",
    next: "اگلا",
    submit: "درخواست جمع کرائیں",
    submitting: "جمع ہو رہا ہے...",
    clearForm: "فارم صاف کریں",
    clearConfirm: "محفوظ شدہ تمام ڈرافٹ معلومات اور منتخب فائلیں صاف کی جائیں؟",
    addEducation: "تعلیمی ریکارڈ شامل کریں",
    remove: "ہٹائیں",
    retryUpload: "دوبارہ اپ لوڈ کریں",
    edit: "ترمیم",
    goToLogin: "لاگ ان صفحے پر جائیں",
    backHome: "ہوم پیج پر واپس جائیں",
  },
  draftSaved: "ڈرافٹ خودکار طور پر آپ کے ڈیوائس پر محفوظ رہتا ہے (پاس ورڈ یا فائلیں محفوظ نہیں ہوتیں)",
  optional: "اختیاری",
  required: "لازمی",
  fields: {
    fullName: "پورا نام",
    fullNamePlaceholder: "اپنا مکمل نام لکھیں",
    email: "ای میل ایڈریس",
    emailPlaceholder: "you@example.com",
    phone: "فون / واٹس ایپ نمبر",
    countryCode: "کوڈ",
    country: "ملک",
    searchCountry: "ملک یا کوڈ تلاش کریں...",
    noCountryFound: "کوئی ملک نہیں ملا",
    city: "شہر",
    cityPlaceholder: "اپنا شہر لکھیں",
    address: "پتہ",
    addressPlaceholder: "گلی یا علاقہ",
    age: "عمر",
    agePlaceholder: "مثلاً 22",
    preferredLanguage: "پسندیدہ زبان",
    photo: "پروفائل تصویر",
    photoHint: "JPG یا PNG، زیادہ سے زیادہ 2 ایم بی (موبائل پر خودکار کمپریس ہوتی ہے)",
    guardianHeading: "والدین / سرپرست کی معلومات",
    guardianNote: "درخواست دہندہ کی عمر 18 سال سے کم ہونے کی وجہ سے لازمی ہے",
    guardianName: "سرپرست کا پورا نام",
    guardianNamePlaceholder: "والد، والدہ یا سرپرست کا نام",
    guardianPhone: "سرپرست کا فون / واٹس ایپ",
    guardianRelation: "رشتہ",
    guardianRelationPlaceholder: "مثلاً والد، والدہ، چچا",
    educationHeading: "تعلیمی پس منظر",
    educationNote: "آپ چاہیں تو یہ مرحلہ چھوڑ سکتے ہیں۔",
    educationType: "تعلیم کی قسم",
    eduGeneral: "جنرل / عصری",
    eduIslamic: "دینی / مدرسہ",
    institutionName: "اسکول، یونیورسٹی یا مدرسہ",
    institutionPlaceholder: "ادارے کا نام",
    degreeTitle: "ڈگری / جماعت / درجہ",
    degreePlaceholder: "مثلاً بیچلر، میٹرک، عالمیہ",
    completionYear: "سال",
    certificates: "اسناد / دستاویزات",
    certificatesHint: "PDF، JPG یا PNG، فی فائل زیادہ سے زیادہ 5 ایم بی (نجی طور پر محفوظ)",
    cv: "سی وی / ریزیومے",
    cvHint: "PDF، JPG یا PNG، زیادہ سے زیادہ 5 ایم بی (نجی طور پر محفوظ)",
    qualification: "اعلیٰ تعلیمی قابلیت",
    selectQualification: "قابلیت منتخب کریں",
    experience: "تدریسی تجربہ",
    selectExperience: "تجربہ منتخب کریں",
    specialization: "بنیادی مہارت / شعبہ",
    selectSpecialization: "شعبہ منتخب کریں",
    languagesKnown: "تدریسی زبانیں",
    courseHeading: "کورس کا انتخاب",
    course: "کورس",
    selectCourse: "کورس منتخب کریں",
    coursePreselected: "آپ کے منتخب کردہ کورس صفحے سے پہلے سے منتخب ہے",
    timing: "کلاس کا پسندیدہ وقت",
    selectTiming: "وقت منتخب کریں",
    timingOptions: {
      morning: "صبح",
      afternoon: "دوپہر",
      evening: "شام",
      flexible: "لچکدار / کسی بھی وقت",
    },
    message: "اضافی پیغام",
    messagePlaceholder: "اپنے مقاصد، وقت کی ترجیح یا سوالات لکھیں",
    accountHeading: "اپنا اکاؤنٹ بنائیں",
    accountNote:
      "Supabase Auth سے محفوظ۔ آپ کا پاس ورڈ ہماری ٹیبلز میں محفوظ نہیں ہوتا۔",
    password: "پاس ورڈ",
    passwordPlaceholder: "مضبوط پاس ورڈ بنائیں",
    confirmPassword: "پاس ورڈ کی تصدیق کریں",
    confirmPasswordPlaceholder: "پاس ورڈ دوبارہ لکھیں",
    showPassword: "پاس ورڈ دکھائیں",
    hidePassword: "پاس ورڈ چھپائیں",
    teacherApprovalNote:
      "اساتذہ کے اکاؤنٹ ایڈمن کی جانب سے جائزے اور منظوری تک زیر التوا رہتے ہیں۔",
  },
  passwordRules: {
    title: "پاس ورڈ کی شرائط",
    length: "کم از کم 8 حروف",
    uppercase: "ایک بڑا حرف (A–Z)",
    lowercase: "ایک چھوٹا حرف (a–z)",
    number: "ایک ہندسہ (0–9)",
    match: "دونوں پاس ورڈ ایک جیسے ہیں",
  },
  review: {
    heading: "درخواست کا جائزہ لیں",
    subheading: "جمع کرانے سے پہلے اپنی معلومات اچھی طرح چیک کر لیں۔",
    personalSection: "ذاتی معلومات",
    educationSection: "تعلیم اور دستاویزات",
    courseSection: "منتخب کورس",
    teacherSection: "تدریسی معلومات",
    accountSection: "اکاؤنٹ",
    noEducation: "کوئی تعلیمی اندراج شامل نہیں",
    noFiles: "کوئی فائل اپ لوڈ نہیں کی گئی",
    passwordHidden: "محفوظ طریقے سے ترتیب دیا گیا",
  },
  upload: {
    compressing: "تصویر کمپریس ہو رہی ہے...",
    uploading: "اپ لوڈ ہو رہا ہے...",
    uploaded: "نجی طور پر اپ لوڈ ہو گئی",
    failed: "اپ لوڈ ناکام — دوبارہ کوشش کریں",
    chooseFile: "فائل منتخب کریں",
    addAnother: "دستاویز شامل کریں",
    photoLimit: "JPG/PNG زیادہ سے زیادہ 2 ایم بی",
    docLimit: "PDF/JPG/PNG زیادہ سے زیادہ 5 ایم بی",
  },
  errors: {
    required: "یہ خانہ پر کرنا لازمی ہے۔",
    invalidEmail: "درست ای میل ایڈریس درج کریں۔",
    invalidPhone: "درست فون نمبر درج کریں۔",
    invalidAge: "عمر 3 سے 120 کے درمیان درج کریں۔",
    guardianRequired: "18 سال سے کم عمر درخواست دہندگان کے لیے لازمی ہے۔",
    passwordWeak: "براہ کرم پاس ورڈ کی تمام شرائط پوری کریں۔",
    passwordMismatch: "پاس ورڈ آپس میں میل نہیں کھاتے۔",
    courseRequired: "براہ کرم کورس منتخب کریں۔",
    timingRequired: "براہ کرم پسندیدہ وقت منتخب کریں۔",
    qualificationRequired: "براہ کرم قابلیت منتخب کریں۔",
    experienceRequired: "براہ کرم تجربہ منتخب کریں۔",
    specializationRequired: "براہ کرم شعبہ منتخب کریں۔",
    languagesRequired: "کم از کم ایک زبان منتخب کریں۔",
    fixErrorsBanner: "آگے بڑھنے کے لیے نشان زدہ خانے درست کریں۔",
    submitFailed: "درخواست جمع نہ ہو سکی۔ آپ کا ڈرافٹ محفوظ ہے — دوبارہ کوشش کریں۔",
  },
  serverErrors: {
    RATE_LIMITED: "بہت زیادہ کوششیں ہوئیں۔ چند منٹ انتظار کر کے دوبارہ کوشش کریں۔",
    SERVICE_UNAVAILABLE: "داخلہ سروس عارضی طور پر دستیاب نہیں ہے۔ کچھ دیر بعد دوبارہ کوشش کریں۔",
    INVALID_JSON: "درخواست کا فارمیٹ درست نہیں۔ صفحہ ریفریش کر کے دوبارہ کوشش کریں۔",
    VALIDATION_ERROR: "براہ کرم نشان زدہ خانے درست کریں اور دوبارہ کوشش کریں۔",
    CAPTCHA_FAILED: "سیکیورٹی تصدیق ناکام ہوئی۔ دوبارہ تصدیق کر کے کوشش کریں۔",
    INVALID_COURSE: "منتخب کردہ کورس نہیں ملا۔ براہ کرم کورس دوبارہ منتخب کریں۔",
    INVALID_FILE_REFERENCE: "اپ لوڈ کی گئی ایک فائل نہیں ملی۔ براہ کرم دوبارہ اپ لوڈ کریں۔",
    STORAGE_UNAVAILABLE: "فائل کی تصدیق عارضی طور پر دستیاب نہیں۔ کچھ دیر بعد کوشش کریں۔",
    EMAIL_EXISTS: "اس ای میل کے ساتھ اکاؤنٹ پہلے سے موجود ہے۔ براہ کرم لاگ ان کریں یا دوسری ای میل استعمال کریں۔",
    AUTH_VALIDATION_ERROR: "براہ کرم اپنی ای میل اور پاس ورڈ کی درستگی چیک کریں۔",
    AUTH_CREATE_FAILED: "اس وقت آپ کا اکاؤنٹ نہیں بن سکا۔ آپ کا ڈرافٹ محفوظ ہے — دوبارہ کوشش کریں۔",
    DATABASE_SCHEMA_OUTDATED: "داخلہ سسٹم میں دیکھ بھال جاری ہے۔ براہ کرم بعد میں کوشش کریں۔",
    PROFILE_SAVE_FAILED: "آپ کی پروفائل محفوظ نہیں ہو سکی۔ آپ کا ڈرافٹ محفوظ ہے — دوبارہ کوشش کریں۔",
    APPLICATION_SAVE_FAILED: "آپ کی درخواست محفوظ نہیں ہو سکی۔ آپ کا ڈرافٹ محفوظ ہے — دوبارہ کوشش کریں۔",
    EDUCATION_SAVE_FAILED: "تعلیمی تفصیلات محفوظ نہیں ہو سکیں۔ دوبارہ کوشش کریں۔",
    UNEXPECTED_ERROR: "جمع کراتے وقت غیر متوقع خرابی پیش آئی۔ آپ کا ڈرافٹ محفوظ ہے — دوبارہ کوشش کریں۔",
  },
  success: {
    statusBadge: "درخواست موصول ہو گئی",
    title: "جزاک اللہ خیراً! آپ کی درخواست جمع ہو گئی ہے",
    subtitle: "مستقبل کے حوالے کے لیے نیچے دیا گیا درخواست نمبر محفوظ رکھیں۔",
    appNumberLabel: "درخواست نمبر",
    copyNumber: "کاپی کریں",
    copied: "کاپی ہو گیا",
    nextStepsTitle: "اگلے مراحل",
    step1: "ہم آپ کی ای میل اور فراہم کردہ تفصیلات کی تصدیق کرتے ہیں۔",
    step2: "ہماری تعلیمی ٹیم درخواست کا جائزہ لیتی ہے (اساتذہ کو منظوری کے بعد رسائی ملے گی)۔",
    step3: "ہم داخلے اور کلاس کے وقت کے لیے ای میل یا واٹس ایپ پر رابطہ کرتے ہیں۔",
    step4: "منظوری کے بعد اپنی ای میل اور پاس ورڈ سے لاگ ان کریں۔",
    replyTime: "جواب کا متوقع وقت: 24 تا 48 گھنٹے۔",
    contactTitle: "مدد چاہیے؟",
  },
  languages: {
    en: "English",
    ar: "العربية",
    ur: "اردو",
  },
};

export const ADMISSION_COPY: Record<Language, AdmissionCopy> = { en, ar, ur };

export function getAdmissionCopy(language: Language): AdmissionCopy {
  return ADMISSION_COPY[language] || en;
}
