import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jajaw Printers — Job Order Tracking System",
  description:
    "End-to-end printing job order tracking from Cost Estimate and Proforma Invoice through Production and Delivery Notes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
