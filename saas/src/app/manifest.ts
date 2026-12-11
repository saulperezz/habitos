import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mis Hábitos',
    short_name: 'Mis Hábitos',
    description: 'Hábitos, tareas y diario sincronizados.',
    start_url: '/today',
    display: 'standalone',
    background_color: '#e6e8ec',
    theme_color: '#e6e8ec',
    lang: 'es',
    icons: [
      { src: '/icons/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icono-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
