"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A pop-up panel. Escape and clicks outside close it. */
export function Sheet({ open, onClose, title, className, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  className: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current!;
    if (open && !el.open) {
      el.showModal();
      el.focus();
    } else if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={className}
      tabIndex={-1}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!inside) onClose();
      }}
    >
      <div className="sheet-top">
        <h2>{title}</h2>
        <button type="button" className="quiet" onClick={onClose}>Close</button>
      </div>
      {children}
    </dialog>
  );
}
