import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Toaster } from '@/components/ui/toaster'
import PlatformProvider from '@/app/components/PlatformProvider'
import ErrorBoundary from '@/app/components/common/ErrorBoundary'
import { SettingsProvider } from '@/app/hooks/useSettings'

export const metadata: Metadata = {
  title: 'NIFS 학명 검증 도우미',
  description: '국립수산과학원(NIFS)에서 제공하는 학명 검증 도구. WoRMS, LPSN, CoL 데이터베이스를 통해 정확한 학명을 확인하세요.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'NIFS 학명검증',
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
    <html lang="en">
      <body>
        <ErrorBoundary>
          <SettingsProvider>
            <PlatformProvider>
              {children}
              <Toaster />
            </PlatformProvider>
          </SettingsProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}
