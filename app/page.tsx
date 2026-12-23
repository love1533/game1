'use client';

import dynamic from 'next/dynamic';

const WorldMap = dynamic(() => import('./world/WorldMap'), { ssr: false });

export default function Home() {
  return <WorldMap />;
}
