"use client";

import { AdminRoute } from "@/components/auth/ProtectedRoute";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { AdminApplicationsPanel } from "@/components/admin/AdminApplicationsPanel";
import { useTranslation } from "@/hooks/use-translation";

export default function AdmissionsManagementPage() {
  const { isRTL } = useTranslation();

  return (
    <AdminRoute>
      <div className="min-h-screen bg-[var(--background)]">
        <DashboardSidebar userType="admin" />
        <main
          className={`min-h-screen p-4 lg:p-8 ${isRTL ? "lg:mr-64" : "lg:ml-64"}`}
        >
          <AdminApplicationsPanel
            title="Admissions Management"
            subtitle="Search, review private documents, and approve, defer, or reject student and teacher applications."
            initialStatus="all"
          />
        </main>
      </div>
    </AdminRoute>
  );
}
