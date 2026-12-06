import Portal from "@/components/erp/Portal";

export const metadata = { title: "My account" };

export default function Layout({ children }) {
  return <Portal>{children}</Portal>;
}
