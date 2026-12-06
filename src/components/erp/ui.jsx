"use client";

import { useMemo, useState } from "react";
import { Loader2, Search, Inbox, CircleAlert } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/erp";

/* ------------------------------------------------------------------ */
/* Page-level states                                                   */
/* ------------------------------------------------------------------ */

export function Spinner({ className }) {
  return <Loader2 className={cn("size-4 animate-spin text-muted-foreground", className)} />;
}

export function FullPageLoader({ label = "Loading…" }) {
  return (
    <div className="flex min-h-screen flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
      <Spinner /> {label}
    </div>
  );
}

export function FullPageMessage({ title, message, action }) {
  return (
    <div className="flex min-h-screen flex-1 items-center justify-center p-6">
      <div className="max-w-md space-y-3 border border-border bg-card p-6 text-center">
        <h1 className="text-xl">{title}</h1>
        <p className="text-sm text-muted-foreground">{message}</p>
        {action ? (
          <Button onClick={action.onClick} size="lg">
            {action.label}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function LoadingBlock({ label = "Loading…", className }) {
  return (
    <div className={cn("flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground", className)}>
      <Spinner /> {label}
    </div>
  );
}

export function ErrorBlock({ error, onRetry }) {
  return (
    <div className="flex items-start gap-3 border border-destructive/40 bg-destructive/10 p-4 text-sm">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div className="flex-1 space-y-2">
        <p className="text-destructive">{errorMessage(error)}</p>
        {onRetry ? (
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({ title = "Nothing here yet", message, action, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <Icon className="size-8 text-muted-foreground/60" />
      <p className="text-sm font-medium">{title}</p>
      {message ? <p className="max-w-sm text-xs text-muted-foreground">{message}</p> : null}
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout pieces                                                       */
/* ------------------------------------------------------------------ */

export function PageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ title, description, actions, children, className, bodyClassName }) {
  return (
    <section className={cn("border border-border bg-card", className)}>
      {title || actions ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div>
            {title ? <h2 className="text-base tracking-tight">{title}</h2> : null}
            {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = "default" }) {
  const tones = {
    default: "text-primary",
    good: "text-emerald-500",
    warn: "text-amber-500",
    bad: "text-red-500",
    info: "text-sky-500",
  };
  return (
    <div className="flex items-start justify-between gap-3 border border-border bg-card p-4">
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className={cn("stat-number mt-1 truncate text-2xl font-bold", tones[tone])}>{value}</p>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      {Icon ? <Icon className={cn("size-5 shrink-0", tones[tone])} /> : null}
    </div>
  );
}

export function StatGrid({ children }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

const BADGE_TONES = {
  green: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  red: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
  amber: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  blue: "bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30",
  gray: "bg-muted text-muted-foreground border-border",
  primary: "bg-primary/15 text-primary border-primary/30",
};

const STATUS_TONE = {
  present: "green",
  paid: "green",
  approved: "green",
  returned: "green",
  converted: "green",
  success: "green",
  active: "green",
  absent: "red",
  overdue: "red",
  rejected: "red",
  failed: "red",
  inactive: "red",
  late: "amber",
  half_day: "amber",
  partial: "amber",
  pending: "amber",
  draft: "amber",
  issued: "blue",
  new: "blue",
  contacted: "blue",
  on_leave: "blue",
  waived: "gray",
  refunded: "gray",
};

export function Badge({ children, tone = "gray", className }) {
  return (
    <span className={cn("inline-flex items-center border px-2 py-0.5 text-[11px] font-medium capitalize whitespace-nowrap", BADGE_TONES[tone], className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  if (!status) return null;
  return <Badge tone={STATUS_TONE[status] || "gray"}>{String(status).replace(/_/g, " ")}</Badge>;
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

const controlClass =
  "h-9 w-full min-w-0 border border-input bg-background px-2.5 py-1 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30";

export function Field({ label, hint, error, required, children, className }) {
  return (
    <label className={cn("flex flex-col gap-1.5 text-xs", className)}>
      {label ? (
        <span className="font-medium text-foreground">
          {label}
          {required ? <span className="text-destructive"> *</span> : null}
        </span>
      ) : null}
      {children}
      {hint && !error ? <span className="text-muted-foreground">{hint}</span> : null}
      {error ? <span className="text-destructive">{error}</span> : null}
    </label>
  );
}

export function TextInput({ className, ...props }) {
  return <input className={cn(controlClass, className)} {...props} />;
}

export function TextArea({ className, rows = 3, ...props }) {
  return <textarea rows={rows} className={cn(controlClass, "h-auto py-2", className)} {...props} />;
}

export function Select({ options = [], placeholder, className, ...props }) {
  return (
    <select className={cn(controlClass, "pr-8", className)} {...props}>
      {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…", className }) {
  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(controlClass, "pl-8")}
        type="search"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({ open, onClose, title, description, children, footer, size = "md" }) {
  const widths = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" };
  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose?.() : null)}>
      <DialogContent className={cn("max-h-[90vh] overflow-y-auto bg-background text-sm", widths[size])}>
        <DialogHeader>
          <DialogTitle className="text-base">{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {children}
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title = "Are you sure?", message, confirmLabel = "Delete", busy }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>
            {busy ? <Spinner /> : null} {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">{message}</p>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Data table                                                          */
/* ------------------------------------------------------------------ */

/**
 * columns: [{ key, label, render?(row), className?, sortValue?(row) }]
 */
export function DataTable({ columns, rows, loading, error, onRetry, empty, rowKey = "id", searchKeys, searchPlaceholder, toolbar, pageSize = 25 }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    if (!rows) return [];
    if (!query || !searchKeys?.length) return rows;
    const q = query.toLowerCase();
    return rows.filter((r) =>
      searchKeys.some((k) => {
        const v = typeof k === "function" ? k(r) : r[k];
        return v != null && String(v).toLowerCase().includes(q);
      })
    );
  }, [rows, query, searchKeys]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * pageSize, current * pageSize + pageSize);

  return (
    <div className="space-y-3">
      {searchKeys?.length || toolbar ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {searchKeys?.length ? (
            <SearchInput
              value={query}
              onChange={(v) => {
                setQuery(v);
                setPage(0);
              }}
              placeholder={searchPlaceholder}
            />
          ) : (
            <span />
          )}
          {toolbar ? <div className="flex flex-wrap items-center gap-2">{toolbar}</div> : null}
        </div>
      ) : null}

      {error ? (
        <ErrorBlock error={error} onRetry={onRetry} />
      ) : loading ? (
        <LoadingBlock />
      ) : !filtered.length ? (
        empty || <EmptyState title={query ? "No matches" : "Nothing here yet"} />
      ) : (
        <div className="overflow-x-auto border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                {columns.map((c) => (
                  <th key={c.key} className={cn("px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground", c.className)}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row, i) => (
                <tr key={row[rowKey] ?? i} className="border-b border-border last:border-0 hover:bg-muted/30">
                  {columns.map((c) => (
                    <td key={c.key} className={cn("px-3 py-2 align-middle", c.className)}>
                      {c.render ? c.render(row) : (row[c.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && filtered.length > pageSize ? (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {current * pageSize + 1}–{Math.min(filtered.length, (current + 1) * pageSize)} of {filtered.length}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={current === 0} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            <Button size="sm" variant="outline" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Simple tabs (controlled, keeps state in the page)                   */
/* ------------------------------------------------------------------ */

export function TabBar({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn(
            "-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors",
            value === t.value ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function KeyValue({ items }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="truncate text-sm">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------------------ */
/* Link styled as a button                                             */
/* ------------------------------------------------------------------ */

export function LinkButton({ href, variant = "outline", size = "default", className, children }) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant, size }), className)}>
      {children}
    </Link>
  );
}
