"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/erp/ui";
import { ROLE_LABELS, formatCurrency, formatDate, formatMonth } from "@/lib/erp";

export default function Payslip({ run: r, onClose, schoolName }) {
  if (!r) return null;
  return (
    <Modal
      open={!!r}
      onClose={onClose}
      title="Payslip"
      footer={
        <Button onClick={() => window.print()}>
          <Printer /> Print
        </Button>
      }
    >
      <div id="print-area" className="space-y-3 border border-border p-4 text-sm">
        <div className="flex justify-between">
          <strong>{schoolName}</strong>
          <span>{formatMonth(r.month)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <span className="text-muted-foreground">Employee</span>
          <span>{r.staff?.full_name}</span>
          <span className="text-muted-foreground">Designation</span>
          <span>{r.staff?.designation || ROLE_LABELS[r.staff?.role] || "—"}</span>
          <span className="text-muted-foreground">Basic + allowances</span>
          <span>{formatCurrency(r.base_pay)}</span>
          <span className="text-muted-foreground">Extra pay (substitutions)</span>
          <span>{formatCurrency(r.extra_pay)}</span>
          <span className="text-muted-foreground">Deductions</span>
          <span>− {formatCurrency(r.deductions)}</span>
          <span className="text-muted-foreground">Status</span>
          <span className="capitalize">{r.status}</span>
          {r.paid_at ? (
            <>
              <span className="text-muted-foreground">Paid on</span>
              <span>
                {formatDate(r.paid_at)} {r.payout_ref ? `· ${r.payout_ref}` : ""}
              </span>
            </>
          ) : null}
        </div>
        <div className="flex justify-between border-t border-border pt-3 text-base">
          <span>Net pay</span>
          <strong>{formatCurrency(r.net_pay)}</strong>
        </div>
      </div>
    </Modal>
  );
}
