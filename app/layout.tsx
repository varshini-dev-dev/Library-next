import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Athenaeum — Library Management System',
  description:
    'Library Management System featuring a 3D interactive shelf explorer, searchable book catalogue, member directory, and atomic issue/return circulation.',
  openGraph: {
    title: 'Athenaeum — Library Management System',
    description:
      'Library Management System featuring a 3D interactive shelf explorer, searchable book catalogue, member directory, and atomic issue/return circulation.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Athenaeum — Library Management System',
    description:
      'Library Management System featuring a 3D interactive shelf explorer, searchable book catalogue, member directory, and atomic issue/return circulation.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
