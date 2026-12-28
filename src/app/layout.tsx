import type { Metadata, Viewport } from "next";
import { Anek_Bangla } from "next/font/google";
import { MotionProvider } from "@/components/motion/motion-provider";
import { siteUrl } from "@/lib/site-url";
import { BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Covers Bangla and English. Only the Latin part is preloaded; browsers fetch
// the Bangla part when a page contains Bangla text.
const anek = Anek_Bangla({
  subsets: ["latin"],
  variable: "--font-anek",
  display: "swap",
});

const description =
  "Exam preparation built around your own syllabus and previous-year question papers.";

export const metadata: Metadata = {
  metadataBase: siteUrl(process.env),
  title: {
    default: "EasyPrep: see which topics your exam keeps asking",
    template: "%s | EasyPrep",
  },
  description,
  applicationName: "EasyPrep",
  openGraph: { type: "website", siteName: "EasyPrep", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0a1122",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script may change data attributes here before React starts.
    <html
      lang="en"
      className={`${anek.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col text-lg leading-relaxed">
        <div className="aurora" aria-hidden />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
