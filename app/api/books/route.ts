import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createBook, getBooks } from '@/lib/db';

const createBookSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(180),
  author: z.string().trim().min(1, 'Author is required').max(140),
  isbn: z.string().trim().min(5, 'ISBN is required').max(32),
  category: z.string().trim().min(1, 'Category is required').max(80),
  published_year: z.coerce.number().int().min(1400).max(2100),
  shelf_code: z.string().trim().min(1, 'Shelf code is required').max(24),
  spine_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#1E3A5F'),
  pages: z.coerce.number().int().min(1).max(10000).default(300),
  description: z.string().trim().max(1000).default(''),
  total_copies: z.coerce.number().int().min(1).max(200).default(1),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const books = await getBooks({
      q: searchParams.get('q') || '',
      category: searchParams.get('category') || '',
      availability: searchParams.get('availability') || 'all',
      shelf: searchParams.get('shelf') || '',
      sort: searchParams.get('sort') || 'title',
    });
    return NextResponse.json({ books });
  } catch (error) {
    console.error('GET /api/books error:', error);
    return NextResponse.json({ error: 'Failed to load book catalogue' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createBookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid book data' },
        { status: 400 }
      );
    }

    const result = await createBook(parsed.data);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ book: result.book }, { status: 201 });
  } catch (error) {
    console.error('POST /api/books error:', error);
    return NextResponse.json({ error: 'Failed to add book' }, { status: 500 });
  }
}
