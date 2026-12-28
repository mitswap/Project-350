import { SiteHeader } from "@/components/site-chrome";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main className="flex w-full flex-1 flex-col items-center justify-center gutter py-10">
        {children}
      </main>
    </>
  );
}
