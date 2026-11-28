import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { updateLoan } from '@/lib/db';

const patchLoanSchema = z.object({
  action: z.enum(['return', 'renew']),
  extend_days: z.coerce.number().int().min(1).max(30).default(7),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const loanId = Number(id);
    if (!Number.isInteger(loanId) || loanId <= 0) {
      return NextResponse.json({ error: 'Invalid loan ID' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = patchLoanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid action payload' },
        { status: 400 }
      );
    }

    const result = await updateLoan(loanId, parsed.data);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ loan: result.loan });
  } catch (error) {
    console.error('PATCH /api/loans/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update loan record' }, { status: 500 });
  }
}
