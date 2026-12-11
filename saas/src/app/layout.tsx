import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import './globals.css';

// Se descarga al compilar y se sirve desde /_next/static/media: ningún tercero en ejecución (research D2).
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Mis Hábitos', template: '%s · Mis Hábitos' },
  description: 'Construye hábitos, organiza tus tareas y escribe tu diario. Sincronizado en todos tus dispositivos.',
  applicationName: 'Mis Hábitos',
  appleWebApp: { capable: true, title: 'Mis Hábitos', statusBarStyle: 'default' },
  icons: { icon: '/icons/icono-192.png', apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e6e8ec' },
    { media: '(prefers-color-scheme: dark)', color: '#111216' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={archivo.variable}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
