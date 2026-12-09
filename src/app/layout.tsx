import type { Metadata } from "next";
import { Montserrat, Roboto } from "next/font/google";
import "./globals.css";

const display = Montserrat({ weight: "700", subsets: ["latin"], variable: "--ff-display", display: "swap" });
const body = Roboto({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--ff-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Visa Desk", template: "%s · Visa Desk" },
  description: "Student-pass tracking for international students at Cavendish University Uganda",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-UG" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
