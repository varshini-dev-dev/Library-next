export type MembershipTier = 'Standard' | 'Scholar' | 'Faculty';
export type MemberStatus = 'Active' | 'Suspended';
export type LoanStatus = 'Issued' | 'Overdue' | 'Returned';

export interface Book {
  id: number;
  title: string;
  author: string;
  isbn: string;
  category: string;
  published_year: number;
  shelf_code: string;
  spine_color: string;
  pages: number;
  description: string;
  total_copies: number;
  available_copies: number;
  created_at: string;
}

export interface Member {
  id: number;
  member_code: string;
  full_name: string;
  email: string;
  phone: string;
  membership_tier: MembershipTier;
  status: MemberStatus;
  joined_at: string;
  active_loans_count?: number;
  overdue_loans_count?: number;
}

export interface LoanRecord {
  id: number;
  book_id: number;
  member_id: number;
  issued_at: string;
  due_at: string;
  returned_at: string | null;
  status: LoanStatus;
  notes: string;
  book_title: string;
  book_author: string;
  book_isbn: string;
  book_shelf_code: string;
  book_spine_color: string;
  member_name: string;
  member_code: string;
  member_email: string;
  member_tier: MembershipTier;
}

export interface LibraryStats {
  totalTitles: number;
  totalCopies: number;
  availableCopies: number;
  checkedOutCopies: number;
  totalMembers: number;
  activeMembers: number;
  activeLoans: number;
  overdueLoans: number;
  returnedLoans: number;
  categories: Array<{
    category: string;
    titleCount: number;
    totalCopies: number;
    availableCopies: number;
  }>;
  recentLoans: LoanRecord[];
}

export const TIER_BORROW_LIMITS: Record<MembershipTier, number> = {
  Standard: 3,
  Scholar: 6,
  Faculty: 10,
};

export const BOOK_CATEGORIES = [
  'Architecture & Design',
  'Computer Science',
  'Literature',
  'Philosophy',
  'History',
  'Natural Sciences',
] as const;

export const SHELF_CODES = [
  'A-1',
  'A-2',
  'B-1',
  'B-2',
  'C-1',
  'C-2',
] as const;
