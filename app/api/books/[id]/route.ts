import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { deleteBook, updateBook } from '@/lib/db';

const updateBookSchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  author: z.string().trim().min(1).max(140).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  published_year: z.coerce.number().int().min(1400).max(2100).optional(),
  shelf_code: z.string().trim().min(1).max(24).optional(),
  spine_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  description: z.string().trim().max(1000).optional(),
  total_copies: z.coerce.number().int().min(1).max(200).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const bookId = Number(id);
    if (!Number.isInteger(bookId) || bookId <= 0) {
      return NextResponse.json({ error: 'Invalid book ID' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateBookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload' },
        { status: 400 }
      );
    }

    const result = await updateBook(bookId, parsed.data);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ book: result.book });
  } catch (error) {
    console.error('PATCH /api/books/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update book' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const bookId = Number(id);
    if (!Number.isInteger(bookId) || bookId <= 0) {
      return NextResponse.json({ error: 'Invalid book ID' }, { status: 400 });
    }

    const result = await deleteBook(bookId);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/books/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete book' }, { status: 500 });
  }
}
