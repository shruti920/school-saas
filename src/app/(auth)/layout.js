import Link from "next/link";
import { GraduationCap } from "lucide-react";

export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2 text-foreground">
        <span className="flex size-9 items-center justify-center bg-primary/15">
          <GraduationCap className="size-5 text-primary" />
        </span>
        <span className="text-lg font-semibold">SchoolSaaS</span>
      </Link>
      <div className="w-full max-w-md border border-border bg-card p-6 sm:p-8">{children}</div>
    </div>
  );
}
