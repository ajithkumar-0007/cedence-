import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/bricolage-grotesque";
import { PwaManager } from "@/components/PwaManager";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: "Cadence",
  title: { default: "Cadence — Train with intent. Eat with clarity.", template: "%s · Cadence" },
  description:
    "Cadence is a personal fitness companion: 434 guided exercises, photo meal analysis, personalized calorie and macro targets, progress analytics, friends, challenges and health data import.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Cadence",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#173023",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <PwaManager />
        {children}
      </body>
    </html>
  );
}
