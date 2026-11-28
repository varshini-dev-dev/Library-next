import { NextResponse } from 'next/server';
import { getLibraryStats } from '@/lib/db';

export async function GET() {
  try {
    const stats = await getLibraryStats();
    return NextResponse.json({ stats });
  } catch (error) {
    console.error('GET /api/stats error:', error);
    return NextResponse.json({ error: 'Failed to load library statistics' }, { status: 500 });
  }
}
