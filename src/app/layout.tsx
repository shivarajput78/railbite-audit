import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RailBite Audit | Railway Food Quality & Hygiene Command",
  description:
    "Passenger QR food packaging verification, photo-evidence hygiene reporting, and centralized railway catering audit platform powered by Next.js, PostgreSQL, and MongoDB.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-rail-grid antialiased selection:bg-sky-500/30 selection:text-sky-200">
        {children}
      </body>
    </html>
  );
}
