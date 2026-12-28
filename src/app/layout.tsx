import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EasyPrep",
  description:
    "Exam preparation built around your own syllabus and previous-year question papers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
