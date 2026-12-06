import Portal from "@/components/erp/Portal";

export const metadata = { title: "School Admin" };

export default function Layout({ children }) {
  return <Portal roles={["admin", "accountant", "front_office", "librarian", "transport_manager"]}>{children}</Portal>;
}
