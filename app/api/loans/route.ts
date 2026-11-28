import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getLoans, issueLoan } from '@/lib/db';

const issueLoanSchema = z.object({
  book_id: z.coerce.number().int().positive(),
  member_id: z.coerce.number().int().positive(),
  loan_days: z.coerce.number().int().min(1).max(60).default(14),
  notes: z.string().trim().max(400).default(''),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const loans = await getLoans({
      status: searchParams.get('status') || 'all',
      q: searchParams.get('q') || '',
    });
    return NextResponse.json({ loans });
  } catch (error) {
    console.error('GET /api/loans error:', error);
    return NextResponse.json({ error: 'Failed to load circulation records' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = issueLoanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid loan request' },
        { status: 400 }
      );
    }

    const result = await issueLoan(parsed.data);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ loan: result.loan }, { status: 201 });
  } catch (error) {
    console.error('POST /api/loans error:', error);
    return NextResponse.json({ error: 'Failed to issue book' }, { status: 500 });
  }
}
