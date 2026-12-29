import { RoleLayout } from "@/components/app-shell";

export default function StudentLayout({ children }: LayoutProps<"/student">) {
  return <RoleLayout role="student">{children}</RoleLayout>;
}
