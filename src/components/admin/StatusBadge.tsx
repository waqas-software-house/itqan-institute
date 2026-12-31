'use client';

import { statusColors } from '@/lib/admin-design-system';

const STATUS_LABELS: Record<string, string> = {
  under_review: 'Under Review',
  not_provided: 'Not provided',
};

interface StatusBadgeProps {
  status: string | null | undefined;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  if (!status || !status.trim()) {
    return (
      <span className={`${statusColors.default} ${className}`}>
        Not provided
      </span>
    );
  }

  const normalizedStatus = status.trim().toLowerCase();
  const badgeClass = statusColors[normalizedStatus] || statusColors.default;
  const label =
    STATUS_LABELS[normalizedStatus] ||
    normalizedStatus.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span className={`${badgeClass} whitespace-nowrap ${className}`}>
      {label}
    </span>
  );
}
