import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PIN 11 | Pekan Ilmiah Nasional",
  description: "Pendaftaran seminar Pekan Ilmiah Nasional ke-11 Universitas Lampung",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
