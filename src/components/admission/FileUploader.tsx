"use client";

import { useRef } from "react";
import { Upload, CheckCircle2, AlertCircle, RotateCcw, Trash2, FileText } from "lucide-react";
import type { UploadedFileItem } from "./types";
import type { AdmissionCopy } from "@/lib/admission/i18n";

interface FileUploaderProps {
  id: string;
  label: string;
  hint: string;
  kind: "photo" | "document";
  accept: string;
  multiple?: boolean;
  items: UploadedFileItem[];
  onFilesSelected: (files: FileList) => void;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
  copy: AdmissionCopy;
  badgeLabel: string;
}

export function FileUploader({
  id,
  label,
  hint,
  kind,
  accept,
  multiple = false,
  items,
  onFilesSelected,
  onRetry,
  onRemove,
  copy,
  badgeLabel,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-sm font-semibold text-[var(--text-primary)]"
        >
          {label}
        </label>
        <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-[var(--background-green)] text-[var(--text-secondary)] border border-[var(--border)]">
          {badgeLabel}
        </span>
      </div>

      <p className="text-xs text-[var(--text-muted)]">{hint}</p>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
          }
          e.target.value = "";
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full min-h-[72px] px-4 py-4 rounded-xl border-2 border-dashed border-[var(--border)] hover:border-[var(--primary)] bg-[var(--background)] hover:bg-[var(--background-green)]/40 transition-colors flex flex-col sm:flex-row items-center justify-center gap-2.5 text-sm font-medium text-[var(--primary)]"
      >
        <Upload className="w-5 h-5 shrink-0" />
        <span>
          {items.length > 0 && multiple ? copy.upload.addAnother : copy.upload.chooseFile}
        </span>
        <span className="text-xs font-normal text-[var(--text-muted)]">
          ({kind === "photo" ? copy.upload.photoLimit : copy.upload.docLimit})
        </span>
      </button>

      {items.length > 0 && (
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 flex items-center gap-3"
            >
              {kind === "photo" && item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={item.fileName}
                  className="w-12 h-12 rounded-lg object-cover border border-[var(--border)] shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-[var(--background-green)] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-[var(--primary)]" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                  {item.fileName}
                </p>
                <div className="mt-1 flex items-center gap-2 text-xs">
                  {item.status === "compressing" && (
                    <span className="text-[var(--gold-dark)]">{copy.upload.compressing}</span>
                  )}
                  {item.status === "uploading" && (
                    <span className="text-[var(--primary)]">
                      {copy.upload.uploading} {item.progress}%
                    </span>
                  )}
                  {item.status === "uploaded" && (
                    <span className="flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {copy.upload.uploaded}
                    </span>
                  )}
                  {item.status === "error" && (
                    <span className="flex items-center gap-1 text-red-600">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {item.error || copy.upload.failed}
                    </span>
                  )}
                </div>

                {(item.status === "uploading" || item.status === "compressing") && (
                  <div className="mt-1.5 h-1.5 w-full bg-[var(--border-light)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--primary)] transition-all duration-200"
                      style={{ width: `${Math.max(10, item.progress)}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {item.status === "error" && item.file && (
                  <button
                    type="button"
                    onClick={() => onRetry(item.id)}
                    aria-label={copy.actions.retryUpload}
                    className="p-2 rounded-lg text-[var(--primary)] hover:bg-[var(--background-green)]"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label={copy.actions.remove}
                  className="p-2 rounded-lg text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-300 hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
