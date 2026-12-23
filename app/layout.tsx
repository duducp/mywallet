import '@/styles/globals.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { headers } from 'next/headers';
import { Inter, JetBrains_Mono } from 'next/font/google';
import NextTopLoader from 'nextjs-toploader';
import { ToastProvider } from '@/components/ui/toast';
import { Conexao } from '@/components/shell/conexao';
import { ShellGate } from '@/components/shell/shell-gate';
import { TemaProvider } from '@/components/shell/tema-provider';
import { ViewportVars } from '@/components/shell/viewport-vars';
import { PwaRegister } from '@/components/shell/pwa-register';
import { RolagemAutoOculta } from '@/components/shell/rolagem';
import { ContasProvider } from '@/lib/contas';
import { DensidadeProvider } from '@/lib/densidade';
import { CHAVE_SIDEBAR, LARGURA_MAX, LARGURA_MIN, LARGURA_PADRAO, LARGURA_TRILHO } from '@/lib/sidebar-constantes';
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
// Os valores vêm de lib/sidebar-constantes para não divergirem do provider.
const bootstrap = `try{var t=localStorage.getItem('mywallet:tema');var d=t==='dark'||((!t||t==='system')&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';var z=localStorage.getItem('mywallet:densidade');if(z==='padrao')z='confortavel';if(!z)z='enxuto';if(z==='compacto'||z==='enxuto')document.documentElement.dataset.densidade=z;try{var sb=localStorage.getItem('${CHAVE_SIDEBAR}');var s=sb?JSON.parse(sb):null;var w=(s&&typeof s.largura==='number'&&isFinite(s.largura))?Math.round(s.largura):${LARGURA_PADRAO};w=Math.min(${LARGURA_MAX},Math.max(${LARGURA_MIN},w));var vw=document.documentElement.clientWidth||innerWidth;var teto=Math.max(${LARGURA_MIN},Math.min(${LARGURA_MAX},Math.round(vw*0.4)));w=Math.min(teto,w);var rec=!!(s&&s.recolhida===true);document.documentElement.dataset.sidebar=rec?'recolhida':'expandida';document.documentElement.style.setProperty('--sb-w',(rec?${LARGURA_TRILHO}:w)+'px')}catch(e){}}catch(e){}`;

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
          <Conexao />
          <ContasProvider>
            <Suspense fallback={null}>
              <DensidadeProvider>
                <SidebarProvider>
                  <ShellGate>{children}</ShellGate>
                </SidebarProvider>
              </DensidadeProvider>
            </Suspense>
          </ContasProvider>
          <PwaRegister />
          <ViewportVars />
          <RolagemAutoOculta />
          <TemaProvider />
        </ToastProvider>
      </body>
    </html>
  );
}
