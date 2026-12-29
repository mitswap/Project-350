import { RoleLayout } from "@/components/app-shell";

export default function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  return <RoleLayout role="teacher">{children}</RoleLayout>;
}
