import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hallmark Attendance",
  description: "Barcode class attendance tracker",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
