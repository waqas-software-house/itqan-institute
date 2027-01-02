"use client";

import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { TeacherRoute } from "@/components/auth/ProtectedRoute";
import {
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  Save,
  Users,
  Search,
  AlertCircle,
  X,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useTeacherStudents } from "@/hooks/use-realtime-data";
import { useAuth } from "@/contexts/AuthContext";
import { getTeacherProfile } from "@/lib/supabase-browser";
import { authFetch } from "@/lib/api-client";
import {
  APP_TIMEZONE,
  getTodayDateInTimeZone,
  shiftDateYmd,
  formatCalendarDate,
  NOT_PROVIDED,
} from "@/lib/admin-format";
import { emitDataChanged, useDataSyncListener } from "@/lib/data-sync";

interface TeacherStudentRow {
  id: string;
  name?: string | null;
  email?: string | null;
  avatar?: string | null;
  course?: string | null;
  course_id?: string | null;
}

export default function TeacherAttendancePage() {
  return (
    <TeacherRoute>
      <TeacherAttendanceContent />
    </TeacherRoute>
  );
}

function TeacherAttendanceContent() {
  const { isRTL } = useTranslation();
  const { user } = useAuth();
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateInTimeZone(APP_TIMEZONE));
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [attendance, setAttendance] = useState<Record<string, { status: string; notes: string }>>({});
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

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
    error: fetchError,
    refetch,
  } = useTeacherStudents(teacherId, undefined);

  useDataSyncListener(["attendance", "students", "enrollments"], () => {
    void refetch();
  }, Boolean(teacherId));

  const students = (fetchedStudents || []) as unknown as TeacherStudentRow[];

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
    return students.filter((student) => {
      const name = (student.name || "").toLowerCase();
      const email = (student.email || "").toLowerCase();
      const matchesSearch = !q || name.includes(q) || email.includes(q);
      const matchesCourse =
        selectedCourse === "all" || student.course_id === selectedCourse;
      return matchesSearch && matchesCourse;
    });
  }, [students, searchQuery, selectedCourse]);

  const handleAttendanceChange = (studentKey: string, status: string) => {
    setAttendance((prev) => ({
      ...prev,
      [studentKey]: { status, notes: prev[studentKey]?.notes || "" },
    }));
  };

  const handleNotesChange = (studentKey: string, notes: string) => {
    setAttendance((prev) => ({
      ...prev,
      [studentKey]: { status: prev[studentKey]?.status || "present", notes },
    }));
  };

  const handleSaveAttendance = async () => {
    setBanner(null);
    if (!teacherId) {
      setBanner({ type: "error", text: "Teacher profile not found. Please sign in again." });
      return;
    }

    const keys = Object.keys(attendance).filter((k) => Boolean(attendance[k]?.status));
    if (keys.length === 0) {
      setBanner({ type: "error", text: "Mark at least one student before saving attendance." });
      return;
    }

    const attendanceData = keys
      .map((key) => {
        const [studentId, courseId] = key.split("::");
        if (!studentId || !courseId) return null;
        return {
          student_id: studentId,
          teacher_id: teacherId,
          course_id: courseId,
          date: selectedDate,
          status: attendance[key].status,
          notes: attendance[key].notes || null,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (attendanceData.length === 0) {
      setBanner({ type: "error", text: "No valid course enrollment found for the marked students." });
      return;
    }

    setSaving(true);
    try {
      const response = await authFetch("/api/teacher/students", {
        method: "POST",
        body: JSON.stringify({ attendance: attendanceData }),
        redirectOnUnauthorized: true,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setBanner({ type: "error", text: payload.error || "Failed to save attendance." });
        return;
      }

      setBanner({ type: "success", text: `Saved attendance for ${attendanceData.length} record(s).` });
      emitDataChanged("attendance", "dashboard");
    } catch {
      setBanner({ type: "error", text: "Network error while saving attendance." });
    } finally {
      setSaving(false);
    }
  };

  const getStatusButtonClass = (studentKey: string, status: string) => {
    const currentStatus = attendance[studentKey]?.status;
    const baseClass = "px-3 py-2 rounded-lg font-medium transition-all flex items-center gap-1 text-sm ";

    if (currentStatus === status) {
      switch (status) {
        case "present":
          return baseClass + "bg-green-500 text-white shadow-sm";
        case "absent":
          return baseClass + "bg-red-500 text-white shadow-sm";
        case "late":
          return baseClass + "bg-yellow-500 text-white shadow-sm";
      }
    }

    return baseClass + "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600";
  };

  const navigateDate = (direction: "prev" | "next") => {
    setSelectedDate((prev) => shiftDateYmd(prev, direction === "next" ? 1 : -1));
  };

  const markedPresent = Object.values(attendance).filter((a) => a.status === "present").length;
  const markedAbsent = Object.values(attendance).filter((a) => a.status === "absent").length;
  const markedLate = Object.values(attendance).filter((a) => a.status === "late").length;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <DashboardSidebar userType="teacher" />

      <main className={`p-6 ${isRTL ? "lg:mr-64" : "lg:ml-64"}`}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-7xl mx-auto"
        >
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
              <Calendar className="w-8 h-8 text-emerald-600" />
              Attendance Management
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              Mark real-time attendance for students enrolled in your assigned courses.
            </p>
          </div>

          {banner && (
            <div
              role="status"
              className={`mb-6 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
                banner.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-200"
                  : "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/30 dark:border-red-800 dark:text-red-200"
              }`}
            >
              <span className="flex items-center gap-2">
                {banner.type === "success" ? (
                  <CheckCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                {banner.text}
              </span>
              <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss notification">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {fetchError && (
            <div className="mb-6 px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm">
              {fetchError}
            </div>
          )}

          {/* Real Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{markedPresent}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Marked Present</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <XCircle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{markedAbsent}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Marked Absent</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{markedLate}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Marked Late</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Users className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{students.length}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Enrolled Students</p>
                </div>
              </div>
            </div>
          </div>

          {/* Date Selector & Filters */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 mb-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateDate("prev")}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>
                <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg">
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium text-sm">
                    {formatCalendarDate(selectedDate, true) || selectedDate}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigateDate("next")}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                  aria-label="Next day"
                >
                  <ChevronRight className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>
              </div>

              <div className="flex-1 flex flex-col sm:flex-row gap-3">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search student..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                </div>
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                >
                  <option value="all">All Courses</option>
                  {courseOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Attendance Table */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Mark Attendance ({filteredStudents.length})
              </h2>
              <button
                type="button"
                disabled={saving || filteredStudents.length === 0}
                onClick={() => void handleSaveAttendance()}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Attendance"}
              </button>
            </div>

            {loading ? (
              <div className="p-10 text-center text-gray-500">Loading students...</div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-12 text-center">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-700 dark:text-gray-300 font-medium">No enrolled students found</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Students enrolled in your assigned courses will appear here automatically.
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
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Notes
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {filteredStudents.map((student, index) => {
                      const rowKey = `${student.id}::${student.course_id || ""}`;
                      const displayName = student.name || NOT_PROVIDED;
                      return (
                        <motion.tr
                          key={rowKey}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.03 }}
                          className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  {(student.avatar || displayName).charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <div>
                                <span className="font-medium text-gray-900 dark:text-white block">
                                  {displayName}
                                </span>
                                {student.email && (
                                  <span className="text-xs text-gray-500">{student.email}</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-3 py-1 rounded-full text-sm bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                              {student.course || NOT_PROVIDED}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleAttendanceChange(rowKey, "present")}
                                className={getStatusButtonClass(rowKey, "present")}
                              >
                                <CheckCircle className="w-4 h-4" />
                                Present
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAttendanceChange(rowKey, "absent")}
                                className={getStatusButtonClass(rowKey, "absent")}
                              >
                                <XCircle className="w-4 h-4" />
                                Absent
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAttendanceChange(rowKey, "late")}
                                className={getStatusButtonClass(rowKey, "late")}
                              >
                                <Clock className="w-4 h-4" />
                                Late
                              </button>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <input
                              type="text"
                              placeholder="Add notes..."
                              value={attendance[rowKey]?.notes || ""}
                              onChange={(e) => handleNotesChange(rowKey, e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                            />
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
    </div>
  );
}
