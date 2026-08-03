import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'World of Samolёtiks',
  description: '2D игра «Воздушный бой» на Canvas — Next.js 14 + TypeScript',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
