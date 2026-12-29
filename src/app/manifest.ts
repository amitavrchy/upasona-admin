import type { MetadataRoute } from 'next';
import { PRODUCT } from '@/lib/brand';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${PRODUCT} Admin`,
    short_name: `${PRODUCT} Admin`,
    description: `Content, schedules and community moderation for ${PRODUCT}, by Bangladesh Agniveer.`,
    start_url: '/',
    display: 'standalone',
    background_color: '#fff6e6',
    theme_color: '#8c1d18',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
