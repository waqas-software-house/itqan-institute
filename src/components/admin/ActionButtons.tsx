'use client';

import { Edit2, Trash2, Eye, MoreHorizontal, CheckCircle, XCircle } from 'lucide-react';
import { useState } from 'react';

interface ActionButtonsProps {
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  variant?: 'default' | 'approval' | 'compact';
  disabled?: boolean;
  className?: string;
}

export function ActionButtons({
  onView,
  onEdit,
  onDelete,
  onApprove,
  onReject,
  variant = 'default',
  disabled = false,
  className = ''
}: ActionButtonsProps) {
  const [showDropdown, setShowDropdown] = useState(false);

  const buttonClass = 'p-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

  if (variant === 'compact') {
    return (
      <div className={`relative ${className}`}>
        <button
          type="button"
          onClick={() => setShowDropdown(!showDropdown)}
          className={`${buttonClass} hover:bg-gray-100 dark:hover:bg-gray-700`}
          aria-label="More actions"
        >
          <MoreHorizontal className="w-4 h-4 text-gray-600 dark:text-gray-400" />
        </button>

        {showDropdown && (
          <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50">
            {onView && (
              <button
                type="button"
                onClick={() => { onView(); setShowDropdown(false); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 first:rounded-t-lg"
              >
                <Eye className="w-4 h-4" />
                View Details
              </button>
            )}
            {onApprove && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => { onApprove(); setShowDropdown(false); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
              >
                <CheckCircle className="w-4 h-4" />
                Approve
              </button>
            )}
            {onReject && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => { onReject(); setShowDropdown(false); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => { onEdit(); setShowDropdown(false); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <Edit2 className="w-4 h-4" />
                Edit
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => { onDelete(); setShowDropdown(false); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 last:rounded-b-lg"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {onView && (
        <button
          type="button"
          onClick={onView}
          className={`${buttonClass} text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20`}
          title="View details"
          aria-label="View details"
        >
          <Eye className="w-4 h-4" />
        </button>
      )}
      {onApprove && (
        <button
          type="button"
          disabled={disabled}
          onClick={onApprove}
          className={`${buttonClass} text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20`}
          title="Approve"
          aria-label="Approve"
        >
          <CheckCircle className={variant === 'approval' ? 'w-5 h-5' : 'w-4 h-4'} />
        </button>
      )}
      {onReject && (
        <button
          type="button"
          disabled={disabled}
          onClick={onReject}
          className={`${buttonClass} text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20`}
          title="Reject"
          aria-label="Reject"
        >
          <XCircle className={variant === 'approval' ? 'w-5 h-5' : 'w-4 h-4'} />
        </button>
      )}
      {onEdit && (
        <button
          type="button"
          disabled={disabled}
          onClick={onEdit}
          className={`${buttonClass} text-[#0D4D2F] dark:text-[#DFC260] hover:bg-[#0D4D2F]/10 dark:hover:bg-[#C9A84C]/20`}
          title="Edit"
          aria-label="Edit"
        >
          <Edit2 className="w-4 h-4" />
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          disabled={disabled}
          onClick={onDelete}
          className={`${buttonClass} text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20`}
          title="Delete"
          aria-label="Delete"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
