import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as SonnerToaster } from 'sonner'
import ErrorBoundary from '@/app/components/common/ErrorBoundary'
import { SettingsProvider } from '@/app/hooks/useSettings'
import { AppShell } from '@/app/components/layout'

export const metadata: Metadata = {
  title: 'fisheryON - 수산과학 통합 플랫폼',
  description: '수산과학 연구자를 위한 통합 플랫폼. 학명 검증, 최초기록, 문헌정보, 연구동향을 한곳에서.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'fisheryON',
  },
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: '/icon-192x192.png',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#2563eb',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ko">
      <body>
        <ErrorBoundary>
          <SettingsProvider>
            <AppShell>
              {children}
              <Toaster />
              <SonnerToaster position="top-center" richColors />
            </AppShell>
          </SettingsProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}
