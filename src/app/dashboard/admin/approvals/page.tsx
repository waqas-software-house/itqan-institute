"use client";

import { AdminRoute } from "@/components/auth/ProtectedRoute";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminApplicationsPanel } from "@/components/admin/AdminApplicationsPanel";

export default function ApprovalsPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <AdminApplicationsPanel
          title="Pending Approvals"
          subtitle="Review new student and teacher applications waiting for admin approval."
          initialStatus="pending"
        />
      </AdminLayout>
    </AdminRoute>
  );
}