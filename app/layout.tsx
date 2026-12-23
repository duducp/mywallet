import '@/styles/globals.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { headers } from 'next/headers';
import { Inter, JetBrains_Mono } from 'next/font/google';
import NextTopLoader from 'nextjs-toploader';
import { ToastProvider } from '@/components/ui/toast';
import { Connection } from '@/components/shell/connection';
import { ShellGate } from '@/components/shell/shell-gate';
import { ThemeProvider } from '@/components/shell/theme-provider';
import { ViewportVars } from '@/components/shell/viewport-vars';
import { PwaRegister } from '@/components/shell/pwa-register';
import { AutoHideScrollbar } from '@/components/shell/scrollbar-autohide';
import { AccountsProvider } from '@/lib/accounts';
import { DensityProvider } from '@/lib/density';
import { SIDEBAR_KEY, MAX_WIDTH, MIN_WIDTH, DEFAULT_WIDTH, RAIL_WIDTH } from '@/lib/sidebar-constants';
import { SidebarProvider } from '@/lib/sidebar';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono-source',
  display: 'swap',
});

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
  interactiveWidget: 'resizes-content',
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f6f8' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0d12' },
  ],
};

// Tema, densidade e largura da sidebar aplicados antes do primeiro paint.
// Os valores vêm de lib/sidebar-constants para não divergirem do provider.
const bootstrap = `try{var t=localStorage.getItem('mywallet:tema');var d=t==='dark'||((!t||t==='system')&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';var z=localStorage.getItem('mywallet:densidade');if(z==='padrao')z='confortavel';if(!z)z='enxuto';if(z==='compacto'||z==='enxuto')document.documentElement.dataset.density=z;try{var sb=localStorage.getItem('${SIDEBAR_KEY}');var s=sb?JSON.parse(sb):null;var w=(s&&typeof s.largura==='number'&&isFinite(s.largura))?Math.round(s.largura):${DEFAULT_WIDTH};w=Math.min(${MAX_WIDTH},Math.max(${MIN_WIDTH},w));var vw=document.documentElement.clientWidth||innerWidth;var cap=Math.max(${MIN_WIDTH},Math.min(${MAX_WIDTH},Math.round(vw*0.4)));w=Math.min(cap,w);var isCollapsed=!!(s&&s.recolhida===true);document.documentElement.dataset.sidebar=isCollapsed?'collapsed':'expanded';document.documentElement.style.setProperty('--sb-w',(isCollapsed?${RAIL_WIDTH}:w)+'px')}catch(e){}}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang='pt-BR' suppressHydrationWarning data-sidebar-floating='' className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: bootstrap,
          }}
        />
      </head>
      <body className='bg-background-full text-text-primary antialiased'>
        <NextTopLoader color='#3478f6' height={2} showSpinner={false} crawlSpeed={180} speed={240} zIndex={100} />
        <ToastProvider>
          <Connection />
          <AccountsProvider>
            <Suspense fallback={null}>
              <DensityProvider>
                <SidebarProvider>
                  <ShellGate>{children}</ShellGate>
                </SidebarProvider>
              </DensityProvider>
            </Suspense>
          </AccountsProvider>
          <PwaRegister />
          <ViewportVars />
          <AutoHideScrollbar />
          <ThemeProvider />
        </ToastProvider>
      </body>
    </html>
  );
}
