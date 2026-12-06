import Portal from "@/components/erp/Portal";

export const metadata = { title: "Super Admin" };

export default function Layout({ children }) {
  return <Portal roles={["super_admin"]}>{children}</Portal>;
}
