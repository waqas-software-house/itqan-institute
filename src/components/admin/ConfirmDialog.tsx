'use client';

import { AlertTriangle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { adminClasses } from '@/lib/admin-design-system';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
  isLoading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'danger',
  isLoading = false
}: ConfirmDialogProps) {
  const typeStyles = {
    danger: {
      icon: AlertTriangle,
      iconBg: 'bg-red-100 dark:bg-red-900/30',
      iconColor: 'text-red-600 dark:text-red-400',
      button: adminClasses.button.danger
    },
    warning: {
      icon: AlertTriangle,
      iconBg: 'bg-amber-100 dark:bg-amber-900/35',
      iconColor: 'text-amber-700 dark:text-amber-300',
      button: 'px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-medium transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:ring-offset-2'
    },
    info: {
      icon: AlertTriangle,
      iconBg: 'bg-[#E2F1E9] dark:bg-[#143D2C]',
      iconColor: 'text-[#0D4D2F] dark:text-[#F3E3AD]',
      button: adminClasses.button.primary
    }
  };

  const style = typeStyles[type];
  const Icon = style.icon;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#051B11]/60 backdrop-blur-sm z-50"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="bg-white/95 dark:bg-[#0C241A]/95 backdrop-blur-xl rounded-2xl border border-[#0D4D2F]/15 dark:border-[#C9A84C]/25 shadow-2xl max-w-md w-full overflow-hidden">
              <div className="p-6">
                <div className="flex items-start gap-4">
                  <div className={`p-3 rounded-full ${style.iconBg}`}>
                    <Icon className={`w-6 h-6 ${style.iconColor}`} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-[#0D3521] dark:text-[#F4F9F6] mb-2">
                      {title}
                    </h3>
                    <p className="text-sm text-[#527060] dark:text-[#C8D9CF]">
                      {message}
                    </p>
                  </div>
                  <button
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="p-1 hover:bg-[#0D4D2F]/10 dark:hover:bg-white/10 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5 text-[#527060] dark:text-[#8FA89A]" />
                  </button>
                </div>
              </div>

              <div className="px-6 py-4 bg-[#F4F9F6]/85 dark:bg-[#071B12]/70 border-t border-[#0D4D2F]/10 dark:border-[#C9A84C]/20 flex justify-end gap-3">
                <button
                  onClick={onClose}
                  disabled={isLoading}
                  className={adminClasses.button.secondary}
                >
                  {cancelText}
                </button>
                <button
                  onClick={onConfirm}
                  disabled={isLoading}
                  className={style.button}
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Processing...
                    </span>
                  ) : (
                    confirmText
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
