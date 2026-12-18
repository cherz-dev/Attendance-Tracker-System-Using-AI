import type { Metadata } from "next";
import "./globals.css";
import { RouteMotion } from "@/components/RouteMotion";

export const metadata: Metadata = {
  title: "Hallmark Attendance",
  description: "Barcode class attendance tracker",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <RouteMotion />
        {children}
      </body>
    </html>
  );
}
