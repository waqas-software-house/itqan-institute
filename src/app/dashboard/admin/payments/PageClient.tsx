"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminRoute } from "@/components/auth/ProtectedRoute";
import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  AdminCard,
  AdminTable,
  SearchInput,
  FilterSelect,
  Pagination,
  StatusBadge,
  ActionButtons,
  PageHeader,
  EmptyState,
  LoadingSkeleton,
  AdminModal,
} from "@/components/admin";
import {
  CreditCard,
  DollarSign,
  TrendingUp,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { authFetch } from "@/lib/api-client";
import { formatDateTime, NOT_PROVIDED } from "@/lib/admin-format";
import { useDataSyncListener } from "@/lib/data-sync";

interface Payment {
  id: string;
  student_id: string | null;
  student_name: string | null;
  student_email: string | null;
  course_id: string | null;
  course_name: string | null;
  amount: number | string | null;
  currency: string | null;
  payment_method?: string | null;
  method?: string | null;
  status: string | null;
  transaction_id?: string | null;
  payment_date?: string | null;
  due_date?: string | null;
  created_at?: string | null;
  invoice_number?: string | null;
  notes?: string | null;
}

interface PaymentStats {
  totalRevenue: number;
  monthlyRevenue: number;
  pendingAmount: number;
  pendingCount: number;
  paidCount: number;
  totalCount: number;
}

const statusOptions = [
  { value: "", label: "All Status" },
  { value: "paid", label: "Paid" },
  { value: "completed", label: "Completed" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

const methodOptions = [
  { value: "", label: "All Methods" },
  { value: "stripe", label: "Stripe" },
  { value: "paypal", label: "PayPal" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cash", label: "Cash" },
  { value: "other", label: "Other" },
];

function formatAmount(currency: string | null | undefined, amount: number | string | null | undefined): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return NOT_PROVIDED;
  return `${currency || "USD"} ${num.toFixed(2)}`;
}

function formatMethod(p: Payment): string {
  const raw = (p.payment_method || p.method || "").trim();
  if (!raw) return NOT_PROVIDED;
  return raw.replace(/_/g, " ");
}

export default function PaymentsPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <PaymentsContent />
      </AdminLayout>
    </AdminRoute>
  );
}

function PaymentsContent() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState<PaymentStats>({
    totalRevenue: 0,
    monthlyRevenue: 0,
    pendingAmount: 0,
    pendingCount: 0,
    paidCount: 0,
    totalCount: 0,
  });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 10;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewPayment, setViewPayment] = useState<Payment | null>(null);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (methodFilter) params.set("method", methodFilter);

      const res = await authFetch(`/api/admin/payments?${params.toString()}`, {
        redirectOnUnauthorized: true,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to fetch payments");
      }

      const list: Payment[] = Array.isArray(json.payments) ? json.payments : [];
      setPayments(list);
      setTotal(Number(json.filteredTotal ?? json.total ?? json.pagination?.total ?? list.length));
      if (json.stats) {
        setStats({
          totalRevenue: Number(json.stats.totalRevenue ?? 0),
          monthlyRevenue: Number(json.stats.monthlyRevenue ?? 0),
          pendingAmount: Number(json.stats.pendingAmount ?? 0),
          pendingCount: Number(json.stats.pendingCount ?? 0),
          paidCount: Number(json.stats.paidCount ?? 0),
          totalCount: Number(json.stats.totalCount ?? 0),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch payments");
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, methodFilter]);

  useEffect(() => {
    void fetchPayments();
  }, [fetchPayments]);

  useDataSyncListener(["payments", "dashboard"], fetchPayments);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const columns = [
    {
      key: "invoice",
      header: "Invoice",
      render: (p: Payment) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#E2F1E9] dark:bg-[#C9A84C]/20 rounded-full flex items-center justify-center">
            <Receipt className="w-5 h-5 text-[#0D4D2F] dark:text-[#DFC260]" />
          </div>
          <div>
            <p className="font-medium text-gray-900 dark:text-gray-100">
              {p.invoice_number ? `#${p.invoice_number}` : NOT_PROVIDED}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {p.course_name || NOT_PROVIDED}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "student",
      header: "Student",
      render: (p: Payment) => (
        <div>
          <p className="font-medium text-gray-900 dark:text-gray-100">{p.student_name || NOT_PROVIDED}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{p.student_email || NOT_PROVIDED}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: (p: Payment) => (
        <span className="font-semibold text-gray-900 dark:text-gray-100">
          {formatAmount(p.currency, p.amount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p: Payment) => <StatusBadge status={p.status || "pending"} />,
    },
    {
      key: "method",
      header: "Method",
      render: (p: Payment) => (
        <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
          {formatMethod(p)}
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (p: Payment) => (
        <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
          {formatDateTime(p.payment_date || p.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (p: Payment) => (
        <ActionButtons onView={() => setViewPayment(p)} />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Payments"
        description="Manage payments and transactions (global totals across all records)"
        action={
          <button
            type="button"
            onClick={() => void fetchPayments()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <AdminCard>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Revenue (All Time)</p>
              <p className="text-2xl font-bold">${stats.totalRevenue.toFixed(2)}</p>
              <p className="text-xs text-gray-400">This month: ${stats.monthlyRevenue.toFixed(2)}</p>
            </div>
          </div>
        </AdminCard>
        <AdminCard>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center">
              <CreditCard className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Pending Amount</p>
              <p className="text-2xl font-bold">${stats.pendingAmount.toFixed(2)}</p>
              <p className="text-xs text-gray-400">{stats.pendingCount} pending transaction(s)</p>
            </div>
          </div>
        </AdminCard>
        <AdminCard>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#E2F1E9] dark:bg-[#C9A84C]/20 rounded-full flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-[#0D4D2F] dark:text-[#DFC260]" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Transactions</p>
              <p className="text-2xl font-bold">{stats.totalCount}</p>
              <p className="text-xs text-gray-400">{stats.paidCount} paid</p>
            </div>
          </div>
        </AdminCard>
      </div>

      {error && (
        <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <AdminCard>
        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          <SearchInput
            value={search}
            onChange={(val) => {
              setPage(1);
              setSearch(val);
            }}
            placeholder="Search payments..."
            className="sm:w-80"
          />
          <FilterSelect
            value={statusFilter}
            onChange={(val) => {
              setPage(1);
              setStatusFilter(val);
            }}
            options={statusOptions}
            placeholder="Filter by status"
            className="sm:w-44"
          />
          <FilterSelect
            value={methodFilter}
            onChange={(val) => {
              setPage(1);
              setMethodFilter(val);
            }}
            options={methodOptions}
            placeholder="Filter by method"
            className="sm:w-44"
          />
        </div>

        <p className="text-xs text-gray-500 mb-4">
          Showing {payments.length} of {total} matching ({stats.totalCount} total)
        </p>

        {loading ? (
          <LoadingSkeleton rows={5} columns={7} />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No payments found"
            description={search || statusFilter || methodFilter ? "Try adjusting filters" : "No payments yet"}
          />
        ) : (
          <AdminTable
            data={payments}
            columns={columns}
            keyExtractor={(p) => p.id}
          />
        )}

        <Pagination
          currentPage={page}
          totalPages={totalPages}
          totalItems={total}
          itemsPerPage={limit}
          onPageChange={setPage}
          className="mt-6"
        />
      </AdminCard>

      <AdminModal
        isOpen={!!viewPayment}
        onClose={() => setViewPayment(null)}
        title="Payment Details"
        size="md"
      >
        {viewPayment && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-[#E2F1E9] dark:bg-[#C9A84C]/20 rounded-full flex items-center justify-center">
                <Receipt className="w-8 h-8 text-[#0D4D2F] dark:text-[#DFC260]" />
              </div>
              <div>
                <h3 className="text-xl font-semibold">
                  {viewPayment.invoice_number ? `#${viewPayment.invoice_number}` : NOT_PROVIDED}
                </h3>
                <StatusBadge status={viewPayment.status || "pending"} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <div>
                <p className="text-sm text-gray-500">Student</p>
                <p className="font-medium">{viewPayment.student_name || NOT_PROVIDED}</p>
                <p className="text-sm text-gray-400">{viewPayment.student_email || NOT_PROVIDED}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Course</p>
                <p className="font-medium">{viewPayment.course_name || NOT_PROVIDED}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Amount</p>
                <p className="text-lg font-semibold">
                  {formatAmount(viewPayment.currency, viewPayment.amount)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Method</p>
                <p className="font-medium capitalize">{formatMethod(viewPayment)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Payment Date</p>
                <p className="font-medium text-sm">
                  {formatDateTime(viewPayment.payment_date || viewPayment.created_at)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Transaction ID</p>
                <p className="font-medium font-mono text-sm">
                  {viewPayment.transaction_id || NOT_PROVIDED}
                </p>
              </div>
            </div>
          </div>
        )}
      </AdminModal>
    </>
  );
}