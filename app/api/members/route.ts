import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createMember, getMembers } from '@/lib/db';

const createMemberSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(160),
  phone: z.string().trim().max(40).default(''),
  membership_tier: z.enum(['Standard', 'Scholar', 'Faculty']).default('Standard'),
  member_code: z.string().trim().max(24).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const members = await getMembers({
      q: searchParams.get('q') || '',
      tier: searchParams.get('tier') || 'all',
      status: searchParams.get('status') || 'all',
    });
    return NextResponse.json({ members });
  } catch (error) {
    console.error('GET /api/members error:', error);
    return NextResponse.json({ error: 'Failed to load members' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid member data' },
        { status: 400 }
      );
    }

    const result = await createMember(parsed.data);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ member: result.member }, { status: 201 });
  } catch (error) {
    console.error('POST /api/members error:', error);
    return NextResponse.json({ error: 'Failed to register member' }, { status: 500 });
  }
}
