import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "cloud-asset-s3", template: "%s · cloud-asset-s3" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
