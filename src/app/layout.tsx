import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Lekha AI — Multilingual Bookkeeping for Indian Micro-Businesses',
  description:
    'Simple voice & manual bookkeeping in Kannada, English, Malayalam, Tamil, Telugu, Hindi, and Marathi with deterministic accounting and GST-ready summaries.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-[#faf8f4] text-[#18181b] antialiased">
        {children}
      </body>
    </html>
  );
}
