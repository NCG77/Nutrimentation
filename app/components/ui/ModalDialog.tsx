"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  titleId: string;
  children: React.ReactNode;
}

/**
 * Accessible native <dialog> wrapper using showModal() so focus trapping,
 * background inerting, Escape-to-close, and overscroll containment work natively.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  titleId,
  children,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          onClose();
        }
      }}
      className="m-auto shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b-2 border-ink bg-white rounded-t-[21px]">
        <h2 id={titleId} className="text-xl font-bold text-ink">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border-2 border-ink bg-canvas hover:bg-[#f5f2e8] text-ink cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
      <div className="p-5 max-h-[76vh] overflow-y-auto">{children}</div>
    </dialog>
  );
}
