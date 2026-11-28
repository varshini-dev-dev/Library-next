import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { deleteMember, updateMember } from '@/lib/db';

const updateMemberSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(160).optional(),
  phone: z.string().trim().max(40).optional(),
  membership_tier: z.enum(['Standard', 'Scholar', 'Faculty']).optional(),
  status: z.enum(['Active', 'Suspended']).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const memberId = Number(id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: 'Invalid member ID' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid member update data' },
        { status: 400 }
      );
    }

    const result = await updateMember(memberId, parsed.data);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ member: result.member });
  } catch (error) {
    console.error('PATCH /api/members/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update member' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const memberId = Number(id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: 'Invalid member ID' }, { status: 400 });
    }

    const result = await deleteMember(memberId);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/members/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete member' }, { status: 500 });
  }
}
