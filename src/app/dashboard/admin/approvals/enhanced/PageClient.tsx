"use client";

import { AdminRoute } from "@/components/auth/ProtectedRoute";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { AdminApplicationsPanel } from "@/components/admin/AdminApplicationsPanel";
import { useTranslation } from "@/hooks/use-translation";

export default function EnhancedApprovalsPage() {
  const { isRTL } = useTranslation();

  return (
    <AdminRoute>
      <div className="min-h-screen bg-[var(--background)]">
        <DashboardSidebar userType="admin" />
        <main
          className={`min-h-screen p-4 lg:p-8 ${isRTL ? "lg:mr-64" : "lg:ml-64"}`}
        >
          <AdminApplicationsPanel
            title="Enhanced Admission Approvals"
            subtitle="Inspect full applicant profiles, optional education records, and temporary signed links for private uploads."
            initialStatus="all"
          />
        </main>
      </div>
    </AdminRoute>
  );
}
