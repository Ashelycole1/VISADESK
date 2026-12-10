import type { Metadata, Viewport } from "next";
import { Montserrat, Roboto } from "next/font/google";
import { ServiceWorker } from "@/components/shell/ServiceWorker";
import "./globals.css";

const display = Montserrat({ weight: "700", subsets: ["latin"], variable: "--ff-display", display: "swap" });
const body = Roboto({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--ff-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Visa Desk", template: "%s · Visa Desk" },
  description: "Student-pass tracking for international students at Cavendish University Uganda",
  appleWebApp: { capable: true, title: "Visa Desk", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#213769" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-UG" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
