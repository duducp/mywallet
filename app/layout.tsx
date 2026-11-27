import '@/styles/globals.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import NextTopLoader from 'nextjs-toploader';
import { ToastProvider } from '@/components/ui/toast';
import { ShellGate } from '@/components/ui/shell-gate';
import { PwaRegister } from '@/components/pwa-register';

export const metadata: Metadata = {
  title: 'MyWallet',
  description: 'Acompanhe suas criptos e veja lucro ou prejuízo',
  applicationName: 'MyWallet',
  appleWebApp: {
    capable: true,
    title: 'MyWallet',
    statusBarStyle: 'default',
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#121212' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='pt-BR' suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "try{if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}",
          }}
        />
      </head>
      <body className='bg-background-full text-text-primary antialiased'>
        <NextTopLoader color='#2563eb' height={2} showSpinner={false} crawlSpeed={180} speed={240} zIndex={100} />
        <ToastProvider>
          <Suspense fallback={null}>
            <ShellGate>{children}</ShellGate>
          </Suspense>
          <PwaRegister />
        </ToastProvider>
      </body>
    </html>
  );
}
