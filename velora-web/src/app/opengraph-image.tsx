import { ImageResponse } from 'next/og';
import { getSettings } from '@/lib/api-server';

// What social apps show for a link to a page without a picture of its own.

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 300;

export default async function OpenGraphImage() {
  const { storeName } = await getSettings();
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 80,
        textAlign: 'center',
        background: '#FAF8F5',
        color: '#1A1A1A',
        fontSize: 110,
        letterSpacing: 16,
      }}
    >
      {storeName}
    </div>,
    size,
  );
}
