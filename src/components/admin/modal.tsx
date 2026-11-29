"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { iconButton } from "./styles";
import { Button, ErrorNote } from "./ui";

type ModalProps = {
  title: string;
  /** A line under the title. */
  text?: ReactNode;
  /** Called once the dialog has closed — by Escape, the ✕, a tap beside it — so that the parent takes it off the page. */
  onClose: () => void;
  /** With this, body and footer are one form, and a submit button in the footer sends it. */
  onSubmit?: () => void;
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * A dialog that opens as soon as it is on the page. On a phone it is a sheet that rises from the bottom,
 * within the thumb's reach — like the shop's own filter sheet; from `sm` up, a card in the middle.
 */
export function Modal({ title, text, onClose, onSubmit, footer, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  const content = (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
      {footer && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {footer}
        </footer>
      )}
    </>
  );

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // The content fills the dialog, so a click on the dialog itself is a click on the backdrop.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white text-ink backdrop:bg-ink/40 motion-safe:open:animate-sheet-up sm:m-auto sm:max-w-lg sm:rounded-2xl sm:motion-safe:open:animate-pop-in"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-1">
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-bold text-balance">
              {title}
            </h2>
            {text && <p className="mt-1 text-sm text-slate">{text}</p>}
          </div>
          <button type="button" aria-label="დახურვა" onClick={() => dialog.current?.close()} className={iconButton}>
            <X aria-hidden className="size-5" />
          </button>
        </header>
        {onSubmit ? (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            {content}
          </form>
        ) : (
          content
        )}
      </div>
    </dialog>
  );
}

type ConfirmProps = {
  title: string;
  children: ReactNode;
  /** What the button that goes through with it says: "წაშლა". */
  confirmLabel: string;
  /** What the button that backs out says — for a dialog whose question is itself about cancelling something. */
  cancelLabel?: string;
  /** The action is one that cannot be taken back: the button is red. */
  danger?: boolean;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
};

/** Asks before something is done that is not undone with a click. */
export function ConfirmDialog({ title, children, confirmLabel, cancelLabel = "გაუქმება", danger = true, pending, error, onConfirm, onClose }: ConfirmProps) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      onSubmit={onConfirm}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button type="submit" look={danger ? "danger" : "primary"} disabled={pending}>
            {pending ? "მიმდინარეობს…" : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-slate">
        {children}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}
