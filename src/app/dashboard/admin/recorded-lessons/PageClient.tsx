"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { AdminRoute } from "@/components/auth/ProtectedRoute";
import {
  PlayCircle,
  Plus,
  Trash2,
  Edit,
  Eye,
  EyeOff,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Search,
  ExternalLink,
  X,
  Clock,
  BookOpen,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { authFetch } from "@/lib/api-client";
import { formatDateTime, NOT_PROVIDED } from "@/lib/admin-format";
import { emitDataChanged, useDataSyncListener } from "@/lib/data-sync";

interface CourseOption {
  id: string;
  title: string;
}

interface TeacherOption {
  id: string;
  full_name: string;
}

interface RecordedLesson {
  id: string;
  title: string;
  description: string | null;
  course_id: string;
  course_title: string | null;
  teacher_id: string;
  teacher_name: string | null;
  video_url: string;
  thumbnail_url: string | null;
  duration: number | null;
  file_format: string | null;
  is_published: boolean;
  published_at: string | null;
  is_free_preview: boolean;
  requires_enrollment: boolean;
  views_count: number;
  likes_count: number;
  created_at: string;
}

interface LessonStats {
  total: number;
  published: number;
  draft: number;
}

const EMPTY_FORM = {
  title: "",
  description: "",
  course_id: "",
  teacher_id: "",
  video_url: "",
  thumbnail_url: "",
  duration: "",
  file_format: "",
  is_published: false,
  is_free_preview: false,
  requires_enrollment: true,
};

export default function AdminRecordedLessonsPage() {
  return (
    <AdminRoute>
      <RecordedLessonsContent />
    </AdminRoute>
  );
}

function RecordedLessonsContent() {
  useTranslation();
  const [lessons, setLessons] = useState<RecordedLesson[]>([]);
  const [stats, setStats] = useState<LessonStats>({ total: 0, published: 0, draft: 0 });
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  const [showModal, setShowModal] = useState(false);
  const [editingLesson, setEditingLesson] = useState<RecordedLesson | null>(null);
  const [deletingLesson, setDeletingLesson] = useState<RecordedLesson | null>(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (statusFilter === "published") params.set("isPublished", "true");
      if (statusFilter === "draft") params.set("isPublished", "false");
      if (courseFilter !== "all") params.set("courseId", courseFilter);

      const lessonsUrl = params.toString()
        ? `/api/admin/lessons?${params.toString()}`
        : "/api/admin/lessons";

      const [lessonsRes, coursesRes, teachersRes] = await Promise.all([
        authFetch(lessonsUrl, { redirectOnUnauthorized: true }),
        authFetch("/api/admin/courses?limit=200", { redirectOnUnauthorized: true }),
        authFetch("/api/admin/teachers?limit=200", { redirectOnUnauthorized: true }),
      ]);

      const lessonsJson = await lessonsRes.json().catch(() => ({}));
      if (!lessonsRes.ok) {
        throw new Error(lessonsJson.error || "Failed to load recorded lessons");
      }

      const fetchedLessons: RecordedLesson[] = Array.isArray(lessonsJson.lessons)
        ? lessonsJson.lessons
        : [];
      setLessons(fetchedLessons);
      setStats(
        lessonsJson.stats || {
          total: fetchedLessons.length,
          published: fetchedLessons.filter((l) => l.is_published).length,
          draft: fetchedLessons.filter((l) => !l.is_published).length,
        }
      );

      if (coursesRes.ok) {
        const coursesJson = await coursesRes.json().catch(() => ({}));
        setCourses(Array.isArray(coursesJson.courses) ? coursesJson.courses : []);
      }

      if (teachersRes.ok) {
        const teachersJson = await teachersRes.json().catch(() => ({}));
        setTeachers(Array.isArray(teachersJson.teachers) ? teachersJson.teachers : []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load recorded lessons");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, courseFilter]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useDataSyncListener(["lessons", "courses", "teachers"], fetchData);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return lessons;
    return lessons.filter((l) => {
      const title = (l.title || "").toLowerCase();
      const course = (l.course_title || "").toLowerCase();
      const teacher = (l.teacher_name || "").toLowerCase();
      return title.includes(q) || course.includes(q) || teacher.includes(q);
    });
  }, [lessons, searchQuery]);

  const openCreateModal = () => {
    setEditingLesson(null);
    setFormData(EMPTY_FORM);
    setError("");
    setShowModal(true);
  };

  const openEditModal = (lesson: RecordedLesson) => {
    setEditingLesson(lesson);
    setFormData({
      title: lesson.title || "",
      description: lesson.description || "",
      course_id: lesson.course_id || "",
      teacher_id: lesson.teacher_id || "",
      video_url: lesson.video_url || "",
      thumbnail_url: lesson.thumbnail_url || "",
      duration: lesson.duration !== null && lesson.duration !== undefined ? String(lesson.duration) : "",
      file_format: lesson.file_format || "",
      is_published: Boolean(lesson.is_published),
      is_free_preview: Boolean(lesson.is_free_preview),
      requires_enrollment: lesson.requires_enrollment !== false,
    });
    setError("");
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const durationValue =
        formData.duration.trim() === "" ? null : Number(formData.duration.trim());
      if (durationValue !== null && (!Number.isFinite(durationValue) || durationValue < 0)) {
        throw new Error("Duration must be a non-negative number of minutes");
      }

      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        course_id: formData.course_id,
        teacher_id: formData.teacher_id,
        video_url: formData.video_url.trim(),
        thumbnail_url: formData.thumbnail_url.trim() || null,
        duration: durationValue,
        file_format: formData.file_format.trim() || null,
        is_published: formData.is_published,
        is_free_preview: formData.is_free_preview,
        requires_enrollment: formData.requires_enrollment,
      };

      const url = editingLesson
        ? `/api/admin/lessons/${editingLesson.id}`
        : "/api/admin/lessons";
      const method = editingLesson ? "PATCH" : "POST";

      const res = await authFetch(url, {
        method,
        body: JSON.stringify(payload),
        redirectOnUnauthorized: true,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to save recorded lesson");
      }

      setSuccess(
        editingLesson
          ? "Recorded lesson updated successfully."
          : "Recorded lesson created successfully."
      );
      setShowModal(false);
      setEditingLesson(null);
      setFormData(EMPTY_FORM);
      emitDataChanged("lessons", "dashboard");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save recorded lesson");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublished = async (lesson: RecordedLesson) => {
    setError("");
    setSuccess("");
    try {
      const res = await authFetch(`/api/admin/lessons/${lesson.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !lesson.is_published }),
        redirectOnUnauthorized: true,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to update publish status");
      }
      setSuccess(
        !lesson.is_published
          ? "Lesson published."
          : "Lesson moved back to draft."
      );
      emitDataChanged("lessons", "dashboard");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update publish status");
    }
  };

  const confirmDelete = async () => {
    if (!deletingLesson) return;
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const res = await authFetch(`/api/admin/lessons/${deletingLesson.id}`, {
        method: "DELETE",
        redirectOnUnauthorized: true,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to delete recorded lesson");
      }
      setSuccess("Recorded lesson deleted.");
      setDeletingLesson(null);
      emitDataChanged("lessons", "dashboard");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete recorded lesson");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-warm-cream/40 flex">
      <DashboardSidebar userType="admin" />

      <main className="flex-1 lg:ml-72 p-4 sm:p-6 lg:p-8 pt-20 lg:pt-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-deep-emerald flex items-center gap-3">
                <PlayCircle className="w-8 h-8 text-royal-gold" />
                Recorded Lessons
              </h1>
              <p className="text-charcoal/70 text-sm mt-1">
                Manage recorded class videos, publishing status, and course assignments.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchData()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-deep-emerald/20 bg-white text-deep-emerald hover:bg-soft-ivory text-sm font-medium transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-deep-emerald text-white hover:bg-deep-emerald/90 text-sm font-medium transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Lesson
              </button>
            </div>
          </div>

          {/* Inline Banners */}
          {error && (
            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {success && (
            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{success}</span>
              </div>
              <button type="button" onClick={() => setSuccess("")} aria-label="Dismiss message">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Global Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-deep-emerald/10 p-5">
              <p className="text-xs uppercase tracking-wider text-charcoal/60">Total Lessons</p>
              <p className="text-2xl font-bold text-deep-emerald mt-1">{stats.total}</p>
            </div>
            <div className="bg-white rounded-xl border border-deep-emerald/10 p-5">
              <p className="text-xs uppercase tracking-wider text-charcoal/60">Published</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{stats.published}</p>
            </div>
            <div className="bg-white rounded-xl border border-deep-emerald/10 p-5">
              <p className="text-xs uppercase tracking-wider text-charcoal/60">Drafts</p>
              <p className="text-2xl font-bold text-amber-700 mt-1">{stats.draft}</p>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-xl border border-deep-emerald/10 p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-charcoal/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, course, or teacher..."
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-deep-emerald/20 text-sm focus:outline-none focus:ring-2 focus:ring-deep-emerald/20"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | "published" | "draft")}
              className="px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-deep-emerald/20"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-deep-emerald/20"
            >
              <option value="all">All Courses</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>

          {/* Count line */}
          <p className="text-xs text-charcoal/60">
            Showing {filteredLessons.length} matching ({stats.total} total)
          </p>

          {/* Table */}
          <div className="bg-white rounded-xl border border-deep-emerald/10 overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-charcoal/60 text-sm">
                Loading recorded lessons...
              </div>
            ) : filteredLessons.length === 0 ? (
              <div className="p-12 text-center">
                <PlayCircle className="w-10 h-10 text-deep-emerald/30 mx-auto mb-3" />
                <p className="text-deep-emerald font-medium">No recorded lessons found</p>
                <p className="text-sm text-charcoal/60 mt-1">
                  Add a new recorded lesson or adjust your filters.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-soft-ivory border-b border-deep-emerald/10">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-deep-emerald">Title</th>
                      <th className="text-left px-4 py-3 font-semibold text-deep-emerald">Course</th>
                      <th className="text-left px-4 py-3 font-semibold text-deep-emerald">Teacher</th>
                      <th className="text-left px-4 py-3 font-semibold text-deep-emerald">Duration</th>
                      <th className="text-left px-4 py-3 font-semibold text-deep-emerald">Status</th>
                      <th className="text-left px-4 py-3 font-semibold text-deep-emerald">Created</th>
                      <th className="text-right px-4 py-3 font-semibold text-deep-emerald">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-deep-emerald/10">
                    {filteredLessons.map((lesson) => (
                      <tr key={lesson.id} className="hover:bg-warm-cream/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-medium text-deep-emerald">{lesson.title}</div>
                          {lesson.description && (
                            <div className="text-xs text-charcoal/60 line-clamp-1 mt-0.5">
                              {lesson.description}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-charcoal/80">
                          <span className="inline-flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-deep-emerald/60" />
                            {lesson.course_title || NOT_PROVIDED}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-charcoal/80">
                          {lesson.teacher_name || NOT_PROVIDED}
                        </td>
                        <td className="px-4 py-3 text-charcoal/80">
                          {lesson.duration !== null && lesson.duration !== undefined ? (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-charcoal/50" />
                              {lesson.duration} min
                            </span>
                          ) : (
                            NOT_PROVIDED
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              lesson.is_published
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {lesson.is_published ? "Published" : "Draft"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-charcoal/70 whitespace-nowrap">
                          {formatDateTime(lesson.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {lesson.video_url && (
                              <a
                                href={lesson.video_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg text-charcoal/70 hover:bg-soft-ivory hover:text-deep-emerald"
                                title="Open Video"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleTogglePublished(lesson)}
                              className="p-1.5 rounded-lg text-charcoal/70 hover:bg-soft-ivory hover:text-deep-emerald"
                              title={lesson.is_published ? "Unpublish" : "Publish"}
                            >
                              {lesson.is_published ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(lesson)}
                              className="p-1.5 rounded-lg text-charcoal/70 hover:bg-soft-ivory hover:text-deep-emerald"
                              title="Edit Lesson"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingLesson(lesson)}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                              title="Delete Lesson"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-deep-emerald/10">
              <h2 className="text-lg font-bold text-deep-emerald">
                {editingLesson ? "Edit Recorded Lesson" : "Add Recorded Lesson"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg hover:bg-soft-ivory text-charcoal/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-deep-emerald mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-deep-emerald mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-deep-emerald mb-1">
                    Course *
                  </label>
                  <select
                    required
                    value={formData.course_id}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, course_id: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm bg-white"
                  >
                    <option value="">Select course...</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-deep-emerald mb-1">
                    Teacher *
                  </label>
                  <select
                    required
                    value={formData.teacher_id}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, teacher_id: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm bg-white"
                  >
                    <option value="">Select teacher...</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-deep-emerald mb-1">
                  Video URL *
                </label>
                <input
                  type="url"
                  required
                  value={formData.video_url}
                  onChange={(e) => setFormData((prev) => ({ ...prev, video_url: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-deep-emerald mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.duration}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, duration: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-deep-emerald mb-1">
                    Format (optional)
                  </label>
                  <input
                    type="text"
                    value={formData.file_format}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, file_format: e.target.value }))
                    }
                    placeholder="mp4"
                    className="w-full px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-deep-emerald mb-1">
                  Thumbnail URL (optional)
                </label>
                <input
                  type="url"
                  value={formData.thumbnail_url}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, thumbnail_url: e.target.value }))
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg border border-deep-emerald/20 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-charcoal/80">
                  <input
                    type="checkbox"
                    checked={formData.is_published}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, is_published: e.target.checked }))
                    }
                  />
                  Published
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-charcoal/80">
                  <input
                    type="checkbox"
                    checked={formData.is_free_preview}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, is_free_preview: e.target.checked }))
                    }
                  />
                  Free Preview
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-charcoal/80">
                  <input
                    type="checkbox"
                    checked={formData.requires_enrollment}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        requires_enrollment: e.target.checked,
                      }))
                    }
                  />
                  Requires Enrollment
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-deep-emerald/10">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-deep-emerald/20 text-sm text-charcoal/80 hover:bg-soft-ivory"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-deep-emerald text-white text-sm font-medium hover:bg-deep-emerald/90 disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : editingLesson
                    ? "Save Changes"
                    : "Create Lesson"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingLesson && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-deep-emerald">Delete Recorded Lesson?</h3>
            <p className="text-sm text-charcoal/70">
              This will permanently remove{" "}
              <span className="font-semibold text-deep-emerald">{deletingLesson.title}</span>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingLesson(null)}
                className="px-4 py-2 rounded-lg border border-deep-emerald/20 text-sm text-charcoal/80 hover:bg-soft-ivory"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void confirmDelete()}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {submitting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
