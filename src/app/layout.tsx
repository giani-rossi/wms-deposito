import type { Metadata, Viewport } from "next";
import { resolveSiteUrl } from "@/lib/site-config";
import "./globals.css";

const siteUrl = resolveSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "WMS Depósito",
  description: "Sistema de gestión de depósito para operación logística",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "WMS Depósito",
    description: "Sistema de gestión de depósito para operación logística",
    url: siteUrl,
    siteName: "CLI Logística",
    locale: "es_AR",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-background antialiased">{children}</body>
    </html>
  );
}
