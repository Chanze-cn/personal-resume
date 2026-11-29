import { useEffect, useId, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { AlertCircle, ChevronDown, Ellipsis, FileUp, X } from 'lucide-react';
import { errorMessages } from './i18n';
import { useTranslate } from './state';

export function ErrorMessage({ message, retry }: { message?: string; retry?: () => void }) {
  const t = useTranslate();
  if (!message) return null;
  return (
    <div className="alert alert-error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{Object.hasOwn(errorMessages, message) ? t(errorMessages[message]!) : message}</span>
      {retry && (
        <button className="button button-quiet" onClick={retry}>
          {t('Retry')}
        </button>
      )}
    </div>
  );
}

export function Loading() {
  const t = useTranslate();
  return (
    <div className="loading-state" role="status">
      <span className="sr-only">{t('Loading…')}</span>
      <div aria-hidden="true" />
      <div aria-hidden="true" />
      <div aria-hidden="true" />
    </div>
  );
}

export function Title({
  title,
  description,
  children,
}: PropsWithChildren<{
  title: string;
  description?: string;
}>) {
  return (
    <header className="page-title">
      <div className="page-title-copy">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

export function Pill({
  children,
  tone = 'neutral',
}: PropsWithChildren<{
  tone?: 'neutral' | 'accent' | 'warning' | 'success';
}>) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

export function EmptyState({
  icon,
  title,
  description,
  children,
}: PropsWithChildren<{
  icon: ReactNode;
  title: string;
  description?: string;
}>) {
  return (
    <section className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        {icon}
      </span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {children && <div className="actions">{children}</div>}
    </section>
  );
}

export function Popover({
  label,
  displayLabel,
  icon,
  iconOnly = false,
  align = 'end',
  closeOnAction = true,
  className = '',
  children,
}: PropsWithChildren<{
  label: string;
  displayLabel?: string;
  icon?: ReactNode;
  iconOnly?: boolean;
  align?: 'start' | 'end';
  closeOnAction?: boolean;
  className?: string;
}>) {
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !details.current?.contains(event.target) &&
        details.current
      ) {
        details.current.open = false;
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  return (
    <details
      className={`popover ${className}`}
      ref={details}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && details.current?.open) {
          event.stopPropagation();
          details.current.open = false;
          trigger.current?.focus();
        }
      }}
    >
      <summary
        ref={trigger}
        className={`button popover-trigger${iconOnly ? ' icon-button' : ''}`}
        aria-label={label}
        title={iconOnly ? label : undefined}
      >
        {icon ?? (iconOnly ? <Ellipsis size={19} /> : null)}
        {!iconOnly && (
          <>
            <span className="popover-label">{displayLabel ?? label}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </>
        )}
      </summary>
      <div
        className={`popover-panel popover-${align}`}
        onClick={(event) => {
          if (!closeOnAction || !(event.target instanceof Element)) return;
          const action = event.target.closest('button, a, label.menu-item');
          if (action && !action.matches(':disabled') && details.current) {
            details.current.open = false;
            trigger.current?.focus({ preventScroll: true });
          }
        }}
      >
        {children}
      </div>
    </details>
  );
}

export function Dialog({
  title,
  description,
  onDismiss,
  children,
  wide = false,
}: PropsWithChildren<{
  title: string;
  description?: string;
  onDismiss: () => void;
  wide?: boolean;
}>) {
  const t = useTranslate();
  const titleId = useId();
  const descriptionId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previouslyFocused = document.activeElement;
    node.showModal();
    node.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      node.close();
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);
  return (
    <dialog
      className={`dialog${wide ? ' dialog-wide' : ''}`}
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onDismiss();
      }}
    >
      <div className="dialog-surface">
        <header className="dialog-heading">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p id={descriptionId}>{description}</p>}
          </div>
          <button
            className="button button-quiet icon-button"
            type="button"
            onClick={onDismiss}
            aria-label={t('Close dialog')}
          >
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export interface Confirmation {
  title: string;
  description: string;
  action: string;
  accept: () => void;
  danger?: boolean;
}

export function ConfirmDialog({
  confirmation,
  onDismiss,
}: {
  confirmation: Confirmation;
  onDismiss: () => void;
}) {
  const t = useTranslate();
  return (
    <Dialog title={confirmation.title} description={confirmation.description} onDismiss={onDismiss}>
      <div className="dialog-actions">
        <button type="button" className="button" data-autofocus onClick={onDismiss}>
          {t('Cancel')}
        </button>
        <button
          type="button"
          className={`button ${confirmation.danger ? 'button-danger' : 'primary'}`}
          onClick={confirmation.accept}
        >
          {confirmation.action}
        </button>
      </div>
    </Dialog>
  );
}

export function ConfirmationPrompt({
  confirmation,
  dismiss,
}: {
  confirmation?: Confirmation;
  dismiss: () => void;
}) {
  if (!confirmation) return null;
  return (
    <ConfirmDialog
      confirmation={{
        ...confirmation,
        accept: () => {
          dismiss();
          confirmation.accept();
        },
      }}
      onDismiss={dismiss}
    />
  );
}

export function ImportFile({
  title,
  onRead,
  className = 'button',
}: {
  title: string;
  onRead: (value: unknown) => void;
  className?: string;
}) {
  const t = useTranslate();
  const [error, setError] = useState('');
  return (
    <>
      <label className={`file-picker ${className}`}>
        <FileUp size={16} aria-hidden="true" />
        {title}
        <input
          className="sr-only"
          type="file"
          accept=".json,application/json"
          onChange={async (event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (!file) return;
            try {
              setError('');
              onRead(JSON.parse(await file.text()));
            } catch {
              setError(t('Could not read the JSON file. Check its format.'));
            }
          }}
        />
      </label>
      <ErrorMessage message={error} />
    </>
  );
}
