"use client";

import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { TeacherRoute } from "@/components/auth/ProtectedRoute";
import {
  Users,
  Search,
  Filter,
  Mail,
  MessageCircle,
  Eye,
  BookOpen,
  TrendingUp,
  X,
  RefreshCw,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useTeacherStudents } from "@/hooks/use-realtime-data";
import { useAuth } from "@/contexts/AuthContext";
import { getTeacherProfile } from "@/lib/supabase-browser";
import { formatDateOnly, NOT_PROVIDED } from "@/lib/admin-format";
import { useDataSyncListener } from "@/lib/data-sync";

interface TeacherStudent {
  enrollment_id?: string;
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  country?: string | null;
  course?: string | null;
  course_id?: string | null;
  progress?: number | null;
  status?: string | null;
  enrolled_at?: string | null;
  avatar?: string | null;
}

export default function TeacherStudentsPage() {
  return (
    <TeacherRoute>
      <TeacherStudentsContent />
    </TeacherRoute>
  );
}

function TeacherStudentsContent() {
  const { isRTL } = useTranslation();
  const { user } = useAuth();
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [selectedStudent, setSelectedStudent] = useState<TeacherStudent | null>(null);
  const [showStudentModal, setShowStudentModal] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!user?.id) return;
      if (user.role === "teacher") {
        const profile = await getTeacherProfile(user.id);
        if (active && profile?.id) {
          setTeacherId(profile.id);
        }
      } else if (user.role === "admin") {
        if (active) setTeacherId(user.id);
      }
    }
    void loadProfile();
    return () => {
      active = false;
    };
  }, [user?.id, user?.role]);

  const {
    students: fetchedStudents,
    loading,
    error,
    refetch,
  } = useTeacherStudents(teacherId, undefined);

  useDataSyncListener(["students", "enrollments", "dashboard"], () => {
    void refetch();
  }, Boolean(teacherId));

  const students = (fetchedStudents || []) as unknown as TeacherStudent[];

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of students) {
      if (s.course_id && s.course) {
        map.set(s.course_id, s.course);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const name = (s.name || "").toLowerCase();
      const email = (s.email || "").toLowerCase();
      const matchesSearch = !q || name.includes(q) || email.includes(q);
      const matchesCourse = selectedCourse === "all" || s.course_id === selectedCourse;
      return matchesSearch && matchesCourse;
    });
  }, [students, searchQuery, selectedCourse]);

  const distinctStudentCount = useMemo(
    () => new Set(students.map((s) => s.id)).size,
    [students]
  );

  const avgProgress = useMemo(() => {
    const values = students
      .map((s) => s.progress)
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (values.length === 0) return null;
    return Math.round(values.reduce((acc, v) => acc + v, 0) / values.length);
  }, [students]);

  const getStatusColor = (status: string | null | undefined) => {
    if (status === "active") {
      return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
    }
    return "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300";
  };

  const getProgressColor = (progress: number) => {
    if (progress >= 70) return "bg-green-500";
    if (progress >= 40) return "bg-yellow-500";
    return "bg-red-500";
  };

  const sanitizePhoneForWa = (phone: string | null | undefined) =>
    phone ? phone.replace(/[^0-9]/g, "") : "";

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <DashboardSidebar userType="teacher" />

      <main className={`p-6 ${isRTL ? "lg:mr-64" : "lg:ml-64"}`}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-7xl mx-auto"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <Users className="w-8 h-8 text-emerald-600" />
                My Students
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                Students actively enrolled in your assigned courses.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Real Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                  <Users className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{distinctStudentCount}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Assigned Students</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{courseOptions.length}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Active Courses</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {avgProgress !== null ? `${avgProgress}%` : NOT_PROVIDED}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Avg Progress</p>
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 mb-6 border border-gray-200 dark:border-gray-700">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-gray-400" />
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                >
                  <option value="all">All Courses</option>
                  {courseOptions.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Students Table */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-gray-500">Loading students...</div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-12 text-center">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-700 dark:text-gray-300 font-medium">No enrolled students found</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Students assigned to your courses will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-700/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Student
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Course
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Progress
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Enrolled Date
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {filteredStudents.map((student, index) => {
                      const waPhone = sanitizePhoneForWa(student.phone);
                      const progressVal =
                        typeof student.progress === "number" && Number.isFinite(student.progress)
                          ? student.progress
                          : null;
                      return (
                        <motion.tr
                          key={student.enrollment_id || `${student.id}-${student.course_id || index}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.03 }}
                          className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  {(student.avatar || student.name || "?").charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <div>
                                <p className="font-medium text-gray-900 dark:text-white">
                                  {student.name || NOT_PROVIDED}
                                </p>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                  {student.email || NOT_PROVIDED}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-3 py-1 rounded-full text-sm bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                              {student.course || NOT_PROVIDED}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            {progressVal !== null ? (
                              <div className="flex items-center gap-2">
                                <div className="w-24 h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${getProgressColor(progressVal)} rounded-full`}
                                    style={{ width: `${Math.min(100, Math.max(0, progressVal))}%` }}
                                  />
                                </div>
                                <span className="text-sm font-medium text-gray-900 dark:text-white">
                                  {progressVal}%
                                </span>
                              </div>
                            ) : (
                              <span className="text-sm text-gray-400">{NOT_PROVIDED}</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300">
                            {formatDateOnly(student.enrolled_at)}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded-full text-xs capitalize ${getStatusColor(student.status)}`}>
                              {student.status || "active"}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStudent(student);
                                  setShowStudentModal(true);
                                }}
                                className="p-2 text-gray-600 dark:text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-colors"
                                title="View Details"
                              >
                                <Eye className="w-5 h-5" />
                              </button>
                              {student.email && (
                                <a
                                  href={`mailto:${student.email}`}
                                  className="p-2 text-gray-600 dark:text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                                  title="Send Email"
                                >
                                  <Mail className="w-5 h-5" />
                                </a>
                              )}
                              {waPhone && (
                                <a
                                  href={`https://wa.me/${waPhone}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-2 text-gray-600 dark:text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                                  title="WhatsApp"
                                >
                                  <MessageCircle className="w-5 h-5" />
                                </a>
                              )}
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </motion.div>
      </main>

      {/* Student Detail Modal */}
      {showStudentModal && selectedStudent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-gray-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Student Details</h2>
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                  <span className="text-2xl text-emerald-600 dark:text-emerald-400 font-bold">
                    {(selectedStudent.avatar || selectedStudent.name || "?").charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                    {selectedStudent.name || NOT_PROVIDED}
                  </h3>
                  <span className={`px-2 py-1 rounded-full text-xs capitalize ${getStatusColor(selectedStudent.status)}`}>
                    {selectedStudent.status || "active"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Email</p>
                  <p className="text-gray-900 dark:text-white">{selectedStudent.email || NOT_PROVIDED}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Phone</p>
                  <p className="text-gray-900 dark:text-white">{selectedStudent.phone || NOT_PROVIDED}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Country</p>
                  <p className="text-gray-900 dark:text-white">{selectedStudent.country || NOT_PROVIDED}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Enrolled Date</p>
                  <p className="text-gray-900 dark:text-white">{formatDateOnly(selectedStudent.enrolled_at)}</p>
                </div>
              </div>

              <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Enrolled Course</p>
                  <span className="px-3 py-1 rounded-full text-sm bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                    {selectedStudent.course || NOT_PROVIDED}
                  </span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300 mt-3">
                  Progress:{" "}
                  {typeof selectedStudent.progress === "number"
                    ? `${selectedStudent.progress}%`
                    : NOT_PROVIDED}
                </p>
              </div>

              <div className="flex gap-3">
                {selectedStudent.email && (
                  <a
                    href={`mailto:${selectedStudent.email}`}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Mail className="w-5 h-5" />
                    Send Email
                  </a>
                )}
                {sanitizePhoneForWa(selectedStudent.phone) && (
                  <a
                    href={`https://wa.me/${sanitizePhoneForWa(selectedStudent.phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <MessageCircle className="w-5 h-5" />
                    WhatsApp
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
