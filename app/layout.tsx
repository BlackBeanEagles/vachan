import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vachan — Everyday, handled",
  description: "Turn conversations and documents into clear commitments, approved actions, and verifiable outcomes.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
