import type { Metadata, Viewport } from 'next'

import { MiokiCartDrawer, MiokiCartProvider } from '@/components/mioki-shop'
import './globals.css'

export const metadata: Metadata = {
  title: 'MIOKI STUDIO',
  description:
    'Objetos que resuelven necesidades cotidianas. Home & office, organización y accesorios diseñados por Mioki 3D.',
}

export const viewport: Viewport = {
  themeColor: '#fbf5eb',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="font-sans antialiased">
        <MiokiCartProvider>
          {children}
          <MiokiCartDrawer />
        </MiokiCartProvider>
      </body>
    </html>
  )
}
