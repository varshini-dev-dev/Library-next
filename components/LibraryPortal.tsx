'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Library,
  BookOpen,
  Users,
  ArrowLeftRight,
  BookCheck,
  Search,
  Menu,
  X,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type {
  Book,
  LibraryStats,
  LoanRecord,
  Member,
  MembershipTier,
} from '@/lib/types';
import Library3DStacks from './three/Library3DStacks';
import BookInspectDrawer from './BookInspectDrawer';
import BookCatalogueView from './BookCatalogueView';
import MembersView from './MembersView';
import CirculationView from './CirculationView';
import QuickIssueModal from './QuickIssueModal';

type NavTab = 'overview' | 'catalogue' | 'members' | 'circulation';

interface LibraryPortalProps {
  initialBooks: Book[];
  initialMembers: Member[];
  initialLoans: LoanRecord[];
  initialStats: LibraryStats;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: '3D Stacks & Overview', icon: Library },
  { id: 'catalogue', label: 'Book Catalogue', icon: BookOpen },
  { id: 'members', label: 'Member Directory', icon: Users },
  { id: 'circulation', label: 'Issue & Return', icon: ArrowLeftRight },
];

export default function LibraryPortal({
  initialBooks,
  initialMembers,
  initialLoans,
  initialStats,
}: LibraryPortalProps) {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [books, setBooks] = useState<Book[]>(initialBooks);
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [loans, setLoans] = useState<LoanRecord[]>(initialLoans);
  const [stats, setStats] = useState<LibraryStats>(initialStats);

  // Search & Catalogue filters (shared with 3D Stacks spotlighting!)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'checked_out'>('all');

  const [inspectedBookId, setInspectedBookId] = useState<number | null>(null);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueModalBook, setIssueModalBook] = useState<Book | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3800);
  }, []);

  const refreshAllData = useCallback(async () => {
    const [bRes, mRes, lRes, sRes] = await Promise.all([
      fetch('/api/books'),
      fetch('/api/members'),
      fetch('/api/loans'),
      fetch('/api/stats'),
    ]);
    if (bRes.ok) {
      const bData = await bRes.json();
      setBooks(bData.books);
    }
    if (mRes.ok) {
      const mData = await mRes.json();
      setMembers(mData.members);
    }
    if (lRes.ok) {
      const lData = await lRes.json();
      setLoans(lData.loans);
    }
    if (sRes.ok) {
      const sData = await sRes.json();
      setStats(sData.stats);
    }
  }, []);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (selectedCategory !== 'all' && b.category !== selectedCategory) return false;
      if (availabilityFilter === 'available' && b.available_copies <= 0) return false;
      if (availabilityFilter === 'checked_out' && b.available_copies > 0) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.shelf_code.toLowerCase().includes(q)
      );
    });
  }, [books, searchQuery, selectedCategory, availabilityFilter]);

  const highlightedBookIds = useMemo(
    () => new Set(filteredBooks.map((b) => b.id)),
    [filteredBooks]
  );

  const inspectedBook = useMemo(
    () => books.find((b) => b.id === inspectedBookId) ?? null,
    [books, inspectedBookId]
  );

  // API Operation Handlers
  const handleAddBook = async (payload: {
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
  }): Promise<boolean> => {
    const res = await fetch('/api/books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to add book');
      return false;
    }
    await refreshAllData();
    showToast('success', `Added "${payload.title}" to Shelf ${payload.shelf_code}`);
    return true;
  };

  const handleUpdateBookCopies = async (bookId: number, totalCopies: number) => {
    const res = await fetch(`/api/books/${bookId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ total_copies: totalCopies }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to update inventory');
      return;
    }
    await refreshAllData();
    showToast('success', 'Shelf inventory updated');
  };

  const handleDeleteBook = async (bookId: number) => {
    const res = await fetch(`/api/books/${bookId}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to delete book');
      return;
    }
    setInspectedBookId(null);
    await refreshAllData();
    showToast('success', 'Book removed from catalogue');
  };

  const handleAddMember = async (payload: {
    full_name: string;
    email: string;
    phone: string;
    membership_tier: MembershipTier;
  }): Promise<boolean> => {
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to register member');
      return false;
    }
    await refreshAllData();
    showToast('success', `Registered ${payload.full_name} (${data.member.member_code})`);
    return true;
  };

  const handleToggleMemberStatus = async (member: Member) => {
    const nextStatus = member.status === 'Active' ? 'Suspended' : 'Active';
    const res = await fetch(`/api/members/${member.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to update member status');
      return;
    }
    await refreshAllData();
    showToast('success', `${member.full_name} marked ${nextStatus}`);
  };

  const handleChangeMemberTier = async (memberId: number, tier: MembershipTier) => {
    const res = await fetch(`/api/members/${memberId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ membership_tier: tier }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to update tier');
      return;
    }
    await refreshAllData();
    showToast('success', `Membership tier updated to ${tier}`);
  };

  const handleDeleteMember = async (memberId: number) => {
    const res = await fetch(`/api/members/${memberId}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to delete member');
      return;
    }
    await refreshAllData();
    showToast('success', 'Member record removed');
  };

  const handleIssueLoan = async (payload: {
    book_id: number;
    member_id: number;
    loan_days: number;
    notes: string;
  }): Promise<boolean> => {
    const res = await fetch('/api/loans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to issue book');
      return false;
    }
    await refreshAllData();
    showToast(
      'success',
      `Issued "${data.loan.book_title}" to ${data.loan.member_name}`
    );
    return true;
  };

  const handleReturnLoan = async (loanId: number) => {
    const res = await fetch(`/api/loans/${loanId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'return' }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to return book');
      return;
    }
    await refreshAllData();
    showToast('success', `Returned "${data.loan.book_title}" to Shelf ${data.loan.book_shelf_code}`);
  };

  const handleRenewLoan = async (loanId: number) => {
    const res = await fetch(`/api/loans/${loanId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'renew', extend_days: 7 }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast('error', data.error || 'Failed to renew loan');
      return;
    }
    await refreshAllData();
    showToast('success', `Extended due date for "${data.loan.book_title}" by 7 days`);
  };

  const currentTabLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Overview';

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen bg-slate-50 text-slate-900">
        {/* Desktop Sidebar (248px) */}
        <aside className="hidden w-[248px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="flex h-16 items-center border-b border-slate-200 px-6">
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Athenaeum
            </span>
          </div>

          <nav className="flex-1 space-y-1 p-4" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebarActiveBg"
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 rounded-lg bg-slate-100"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-4 w-4 shrink-0 ${
                      isActive ? 'text-emerald-800' : 'text-slate-400'
                    }`}
                  />
                  <span className="relative z-10 whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Inventory Summary */}
          <div className="border-t border-slate-200 p-5">
            <p className="text-xs font-semibold text-slate-900">Collection Ledger</p>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <dt>Catalogued Titles</dt>
                <dd className="font-mono-tabular font-semibold text-slate-900">
                  {stats.totalTitles}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Available Copies</dt>
                <dd className="font-mono-tabular font-semibold text-emerald-700">
                  {stats.availableCopies} / {stats.totalCopies}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Active Members</dt>
                <dd className="font-mono-tabular font-semibold text-slate-900">
                  {stats.activeMembers}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Overdue Returns</dt>
                <dd
                  className={`font-mono-tabular font-semibold ${
                    stats.overdueLoans > 0 ? 'text-red-700' : 'text-slate-900'
                  }`}
                >
                  {stats.overdueLoans}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="fixed inset-0 bg-slate-900/40"
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 flex h-full w-64 flex-col bg-white shadow-xl"
              >
                <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
                  <span className="font-display text-lg font-bold text-slate-900">
                    Athenaeum
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="space-y-1 p-4">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                          isActive
                            ? 'bg-slate-100 text-slate-900'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar Contract: Breadcrumb left, 1 primary action right */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-8 border-b border-slate-200 bg-white px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm truncate">
                <span className="font-medium text-slate-400">Athenaeum</span>
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
                <h1 className="font-semibold text-slate-900 truncate">{currentTabLabel}</h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIssueModalBook(null);
                setIssueModalOpen(true);
              }}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
            >
              <BookCheck className="h-4 w-4" />
              <span>Issue Book</span>
            </button>
          </header>

          {/* Main Workspace */}
          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-8">
            <AnimatePresence mode="wait">
              {activeTab === 'overview' && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-6"
                >
                  {/* Hero Intro + Quick Search */}
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                    <div>
                      <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                        Library Stacks &amp; Circulation Portal
                      </h2>
                      <p className="mt-1 max-w-2xl text-sm text-slate-600">
                        Search the live catalogue to spotlight volumes in the 3D oak stacks, inspect
                        bindings, or issue and return copies directly to the database.
                      </p>
                    </div>

                    <div className="relative w-full lg:w-80 shrink-0">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Spotlight books on 3D shelves..."
                        className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear spotlight search"
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4-Column Tabular KPI Strip */}
                  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <p className="text-xs font-medium text-slate-500">Catalogued Titles</p>
                      <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-slate-900">
                        {stats.totalTitles}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {stats.totalCopies} total print copies
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <p className="text-xs font-medium text-slate-500">Available on Shelf</p>
                      <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-emerald-700">
                        {stats.availableCopies}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {stats.checkedOutCopies} currently checked out
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <p className="text-xs font-medium text-slate-500">Active Loans</p>
                      <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-slate-900">
                        {stats.activeLoans}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        Across {stats.activeMembers} active members
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <p className="text-xs font-medium text-slate-500">Overdue Returns</p>
                      <p
                        className={`mt-1.5 font-display text-2xl font-semibold tabular-nums ${
                          stats.overdueLoans > 0 ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {stats.overdueLoans}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {stats.returnedLoans} completed returns
                      </p>
                    </div>
                  </div>

                  {/* Interactive 3D Library Stacks Scene */}
                  <Library3DStacks
                    books={books}
                    highlightedIds={highlightedBookIds}
                    selectedBookId={inspectedBookId}
                    onSelectBook={(book) => setInspectedBookId(book.id)}
                  />

                  {/* Balanced 2-Column Operational Split Below 3D Scene */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Left: Category Distribution */}
                    <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          Collection by Discipline
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab('catalogue')}
                          className="text-xs font-medium text-emerald-800 hover:underline"
                        >
                          Open Catalogue
                        </button>
                      </div>

                      <div className="mt-4 space-y-3.5">
                        {stats.categories.map((cat) => {
                          const pct =
                            cat.totalCopies > 0
                              ? Math.round((cat.availableCopies / cat.totalCopies) * 100)
                              : 0;
                          return (
                            <button
                              key={cat.category}
                              type="button"
                              onClick={() => {
                                setSelectedCategory(cat.category);
                                setActiveTab('catalogue');
                              }}
                              className="block w-full text-left group"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-slate-800 group-hover:text-emerald-800">
                                  {cat.category}
                                </span>
                                <span className="font-mono-tabular text-slate-500">
                                  {cat.availableCopies}/{cat.totalCopies} avail · {cat.titleCount} titles
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-emerald-700 transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* Right: Recent Circulation Activity */}
                    <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          Recent Circulation Activity
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab('circulation')}
                          className="text-xs font-medium text-emerald-800 hover:underline"
                        >
                          Manage Issue &amp; Return
                        </button>
                      </div>

                      <div className="mt-2 divide-y divide-slate-100">
                        {stats.recentLoans.map((loan) => {
                          const isReturned = loan.status === 'Returned';
                          const isOverdue = loan.status === 'Overdue';
                          return (
                            <div
                              key={loan.id}
                              className="flex items-center justify-between gap-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-slate-900">
                                  {loan.book_title}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                  {loan.member_name} · {loan.member_code} · Shelf{' '}
                                  {loan.book_shelf_code}
                                </p>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                    isReturned
                                      ? 'text-slate-500'
                                      : isOverdue
                                        ? 'text-red-700'
                                        : 'text-amber-700'
                                  }`}
                                >
                                  {isReturned ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                                  ) : isOverdue ? (
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                  ) : (
                                    <Clock className="h-3.5 w-3.5" />
                                  )}
                                  <span>{loan.status}</span>
                                </span>

                                {!isReturned && (
                                  <button
                                    type="button"
                                    onClick={() => handleReturnLoan(loan.id)}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>Return</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                </motion.div>
              )}

              {activeTab === 'catalogue' && (
                <motion.div
                  key="catalogue"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  <BookCatalogueView
                    books={filteredBooks}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    selectedCategory={selectedCategory}
                    onCategoryChange={setSelectedCategory}
                    availabilityFilter={availabilityFilter}
                    onAvailabilityChange={setAvailabilityFilter}
                    onSelectBook={(book) => setInspectedBookId(book.id)}
                    onQuickIssue={(book) => {
                      setIssueModalBook(book);
                      setIssueModalOpen(true);
                    }}
                    onAddBook={handleAddBook}
                  />
                </motion.div>
              )}

              {activeTab === 'members' && (
                <motion.div
                  key="members"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  <MembersView
                    members={members}
                    onAddMember={handleAddMember}
                    onToggleStatus={handleToggleMemberStatus}
                    onChangeTier={handleChangeMemberTier}
                    onDeleteMember={handleDeleteMember}
                  />
                </motion.div>
              )}

              {activeTab === 'circulation' && (
                <motion.div
                  key="circulation"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  <CirculationView
                    books={books}
                    members={members}
                    loans={loans}
                    onIssueLoan={handleIssueLoan}
                    onReturnLoan={handleReturnLoan}
                    onRenewLoan={handleRenewLoan}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        </div>

        {/* Book 3D Inspection Slide-Over Drawer */}
        <BookInspectDrawer
          book={inspectedBook}
          loans={loans}
          onClose={() => setInspectedBookId(null)}
          onIssueBook={(book) => {
            setInspectedBookId(null);
            setIssueModalBook(book);
            setIssueModalOpen(true);
          }}
          onReturnLoan={handleReturnLoan}
          onDeleteBook={handleDeleteBook}
          onUpdateCopies={handleUpdateBookCopies}
        />

        {/* Quick Issue Book Modal */}
        <QuickIssueModal
          open={issueModalOpen}
          initialBook={issueModalBook}
          books={books}
          members={members}
          onClose={() => setIssueModalOpen(false)}
          onConfirmIssue={handleIssueLoan}
        />

        {/* Clean Action Feedback Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              className={`fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
                toast.type === 'success'
                  ? 'border-emerald-200 bg-white text-slate-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-700" />
              )}
              <span>{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
