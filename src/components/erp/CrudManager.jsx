"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useAction, useSchoolQuery } from "@/features/erp/hooks";
import { ConfirmDialog, DataTable, EmptyState, Field, Modal, Select, Spinner, TextArea, TextInput } from "@/components/erp/ui";
import { cn } from "@/lib/utils";

/**
 * Renders a grid of form fields.
 * field: { name, label, type: text|number|date|time|email|tel|select|textarea|checkbox,
 *          options, required, placeholder, hint, full, min, step, showWhen?(values), onChangeReset? }
 */
export function FormFields({ fields, values, onChange, errors = {} }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {fields
        .filter((f) => !f.showWhen || f.showWhen(values))
        .map((f) => {
          const value = values[f.name] ?? (f.type === "checkbox" ? false : "");
          const set = (v) => {
            const next = { ...values, [f.name]: v };
            (f.onChangeReset || []).forEach((n) => (next[n] = ""));
            onChange(next);
          };
          const opts = typeof f.options === "function" ? f.options(values) : f.options;
          let control;
          if (f.type === "select") {
            control = (
              <Select value={value} onChange={(e) => set(e.target.value)} options={opts || []} placeholder={f.placeholder ?? "Select…"} required={f.required} disabled={f.disabled} />
            );
          } else if (f.type === "textarea") {
            control = <TextArea value={value} onChange={(e) => set(e.target.value)} placeholder={f.placeholder} required={f.required} rows={f.rows || 3} />;
          } else if (f.type === "checkbox") {
            control = (
              <span className="flex h-9 items-center gap-2">
                <input type="checkbox" checked={!!value} onChange={(e) => set(e.target.checked)} className="size-4 accent-primary" />
                <span className="text-muted-foreground">{f.checkboxLabel || "Yes"}</span>
              </span>
            );
          } else {
            control = (
              <TextInput
                type={f.type || "text"}
                value={value}
                onChange={(e) => set(e.target.value)}
                placeholder={f.placeholder}
                required={f.required}
                min={f.min}
                max={f.max}
                step={f.step}
                disabled={f.disabled}
              />
            );
          }
          return (
            <Field key={f.name} label={f.label} hint={f.hint} error={errors[f.name]} required={f.required} className={cn((f.full || f.type === "textarea") && "sm:col-span-2")}>
              {control}
            </Field>
          );
        })}
    </div>
  );
}

/** A modal form wired to a submit handler. */
export function FormModal({ open, onClose, title, description, fields, initial, onSubmit, busy, submitLabel = "Save", size = "md", children }) {
  const [values, setValues] = useState(initial || {});
  const [lastInitial, setLastInitial] = useState(initial);
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setValues(initial || {});
  }

  return (
    <Modal open={open} onClose={onClose} title={title} description={description} size={size}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(values);
        }}
      >
        {children}
        <FormFields fields={fields} values={values} onChange={setValues} />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? <Spinner className="text-primary-foreground" /> : null}
            {submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Generic list + create/edit/delete for a school-scoped table.
 */
export default function CrudManager({
  table,
  select = "*",
  order = { column: "created_at", ascending: false },
  filters = {},
  queryKey,
  columns,
  fields,
  toRow = (v) => v,
  fromRow = (r) => r,
  defaults = {},
  canCreate = true,
  canEdit = true,
  canDelete = true,
  searchKeys,
  searchPlaceholder,
  addLabel = "Add",
  entityName = "record",
  emptyTitle,
  emptyMessage,
  rowActions,
  toolbar,
  modalSize,
  invalidate = [],
  scoped = true,
  modifyQuery,
}) {
  const { schoolId, profile } = useAuth();
  const key = queryKey || [table, JSON.stringify(filters)];
  const [editing, setEditing] = useState(null); // null | {} (new) | row
  const [deleting, setDeleting] = useState(null);

  const query = useSchoolQuery(key, (sid) => {
    let q = supabase.from(table).select(select);
    if (scoped) q = q.eq("school_id", sid);
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== "") q = q.eq(k, v);
    });
    if (modifyQuery) q = modifyQuery(q);
    if (order) q = q.order(order.column, { ascending: order.ascending ?? true });
    return run(q);
  }, { requireSchool: scoped });

  const invalidateKeys = [key.slice(0, 1), ...invalidate];

  const save = useAction(
    async (values) => {
      const row = toRow(values, { schoolId, profile, editing });
      if (editing?.id) {
        return run(supabase.from(table).update(row).eq("id", editing?.id).select().single());
      }
      return run(supabase.from(table).insert(scoped ? { school_id: schoolId, ...row } : row).select().single());
    },
    {
      success: () => (editing?.id ? `${capitalize(entityName)} updated` : `${capitalize(entityName)} added`),
      invalidate: invalidateKeys,
      onSuccess: () => setEditing(null),
    }
  );

  const remove = useAction((row) => run(supabase.from(table).delete().eq("id", row.id)), {
    success: `${capitalize(entityName)} deleted`,
    invalidate: invalidateKeys,
    onSuccess: () => setDeleting(null),
  });

  const allColumns = [
    ...columns,
    ...(canEdit || canDelete || rowActions
      ? [
          {
            key: "_actions",
            label: "",
            className: "w-px text-right",
            render: (row) => (
              <div className="flex justify-end gap-1">
                {rowActions?.(row)}
                {canEdit ? (
                  <Button size="icon-sm" variant="ghost" aria-label="Edit" onClick={() => setEditing(row)}>
                    <Pencil />
                  </Button>
                ) : null}
                {canDelete ? (
                  <Button size="icon-sm" variant="ghost" aria-label="Delete" onClick={() => setDeleting(row)}>
                    <Trash2 className="text-destructive" />
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <DataTable
        columns={allColumns}
        rows={query.data}
        loading={query.isLoading}
        error={query.error}
        onRetry={query.refetch}
        searchKeys={searchKeys}
        searchPlaceholder={searchPlaceholder}
        toolbar={
          <>
            {toolbar}
            {canCreate ? (
              <Button onClick={() => setEditing({})}>
                <Plus /> {addLabel}
              </Button>
            ) : null}
          </>
        }
        empty={
          <EmptyState
            title={emptyTitle || `No ${entityName}s yet`}
            message={emptyMessage}
            action={
              canCreate ? (
                <Button onClick={() => setEditing({})}>
                  <Plus /> {addLabel}
                </Button>
              ) : null
            }
          />
        }
      />

      <FormModal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit ${entityName}` : addLabel}
        fields={fields}
        initial={editing ? (editing?.id ? fromRow(editing) : { ...defaults }) : null}
        onSubmit={(v) => save.mutate(v)}
        busy={save.isPending}
        size={modalSize}
      />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutate(deleting)}
        busy={remove.isPending}
        title={`Delete ${entityName}?`}
        message="This cannot be undone."
      />
    </>
  );
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
