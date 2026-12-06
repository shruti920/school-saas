"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/erp/ui";

/** Shows a generated password once so the admin can hand it over. */
export default function CredentialsDialog({ creds, onClose }) {
  if (!creds) return null;
  const text = `Login: ${typeof window !== "undefined" ? window.location.origin : ""}/login\nEmail: ${creds.email}\nPassword: ${creds.password}`;
  return (
    <Modal
      open={!!creds}
      onClose={onClose}
      title="Login created"
      description="Share these details with the user. The password is shown only once; they can change it from 'My account'."
      size="sm"
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(text);
              toast.success("Copied");
            }}
          >
            Copy
          </Button>
          <Button onClick={onClose}>Done</Button>
        </>
      }
    >
      <pre className="overflow-x-auto border border-border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap">{text}</pre>
    </Modal>
  );
}
