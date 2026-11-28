'use client';

import React, { useState } from 'react';
import {
  BookCheck,
  RotateCcw,
  CalendarPlus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  X,
} from 'lucide-react';
import { TIER_BORROW_LIMITS, type Book, type LoanRecord, type Member } from '@/lib/types';

interface CirculationViewProps {
  books: Book[];
  members: Member[];
  loans: LoanRecord[];
  onIssueLoan: (payload: {
    book_id: number;
    member_id: number;
    loan_days: number;
    notes: string;
  }) => Promise<boolean>;
  onReturnLoan: (loanId: number) => Promise<void>;
  onRenewLoan: (loanId: number) => Promise<void>;
}

export default function CirculationView({
  books,
  members,
  loans,
  onIssueLoan,
  onReturnLoan,
  onRenewLoan,
}: CirculationViewProps) {
  const availableBooks = books.filter((b) => b.available_copies > 0);
  const activeMembers = members.filter((m) => m.status === 'Active');

  const [bookId, setBookId] = useState<number>(availableBooks[0]?.id ?? 0);
  const [memberId, setMemberId] = useState<number>(activeMembers[0]?.id ?? 0);
  const [loanDays, setLoanDays] = useState<number>(14);
  const [notes, setNotes] = useState<string>('');
  const [issuing, setIssuing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'active' | 'Overdue' | 'Returned' | 'all'>('active');
  const [search, setSearch] = useState('');
  const [busyLoanId, setBusyLoanId] = useState<number | null>(null);

  const effectiveBookId = availableBooks.some((b) => b.id === bookId)
    ? bookId
    : (availableBooks[0]?.id ?? 0);
  const effectiveMemberId = activeMembers.some((m) => m.id === memberId)
    ? memberId
    : (activeMembers[0]?.id ?? 0);

  const filteredLoans = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return loans.filter((loan) => {
      if (statusFilter === 'active' && loan.status === 'Returned') return false;
      if (statusFilter === 'Overdue' && loan.status !== 'Overdue') return false;
      if (statusFilter === 'Returned' && loan.status !== 'Returned') return false;
      if (!q) return true;
      return (
        loan.book_title.toLowerCase().includes(q) ||
        loan.book_isbn.toLowerCase().includes(q) ||
        loan.member_name.toLowerCase().includes(q) ||
        loan.member_code.toLowerCase().includes(q)
      );
    });
  }, [loans, statusFilter, search]);

  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveBookId || !effectiveMemberId) return;
    setIssuing(true);
    const ok = await onIssueLoan({
      book_id: effectiveBookId,
      member_id: effectiveMemberId,
      loan_days: loanDays,
      notes,
    });
    setIssuing(false);
    if (ok) {
      setNotes('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Direct Issue Desk Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Circulation Desk — Issue Volume
            </h2>
            <p className="text-xs text-slate-500">
              Atomically checks member quota and decrements shelf inventory in SQLite.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-slate-500">
            {availableBooks.length} titles ready to issue
          </span>
        </div>

        <form onSubmit={handleIssueSubmit} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700">Select Available Book</label>
            <select
              required
              value={effectiveBookId}
              onChange={(e) => setBookId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              {availableBooks.length === 0 ? (
                <option value={0}>No copies available</option>
              ) : (
                availableBooks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.available_copies}/{b.total_copies} · {b.shelf_code})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700">Select Member</label>
            <select
              required
              value={effectiveMemberId}
              onChange={(e) => setMemberId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              {activeMembers.length === 0 ? (
                <option value={0}>No active members</option>
              ) : (
                activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.active_loans_count ?? 0}/{TIER_BORROW_LIMITS[m.membership_tier]})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Loan Term</label>
            <select
              value={loanDays}
              onChange={(e) => setLoanDays(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value={7}>7 Days</option>
              <option value={14}>14 Days</option>
              <option value={21}>21 Days</option>
              <option value={30}>30 Days</option>
            </select>
          </div>

          <div className="md:col-span-3 flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700">Note (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Course reserve..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={issuing || !effectiveBookId || !effectiveMemberId}
              className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <BookCheck className="h-3.5 w-3.5" />
              <span>{issuing ? 'Issuing' : 'Issue'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Ledger Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'active', label: 'Active Loans' },
              { id: 'Overdue', label: 'Overdue' },
              { id: 'Returned', label: 'Returned History' },
              { id: 'all', label: 'All Records' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by book or member..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Circulation Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filteredLoans.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-900">No circulation records found</p>
            <p className="mt-1 text-xs text-slate-500">
              Switch tabs or issue a volume using the desk above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 pr-4 pl-5">Book</th>
                  <th className="px-4 py-3">Borrower</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Due / Returned</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="py-3 pr-5 pl-4 text-right">Operation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLoans.map((loan) => {
                  const isReturned = loan.status === 'Returned';
                  const isOverdue = loan.status === 'Overdue';
                  const issuedDate = new Date(loan.issued_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  });
                  const dueDate = new Date(loan.due_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });

                  return (
                    <tr key={loan.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="py-3 pr-4 pl-5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-7 w-1.5 shrink-0 rounded-sm"
                            style={{ backgroundColor: loan.book_spine_color }}
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">{loan.book_title}</p>
                            <p className="font-mono-tabular text-xs text-slate-500">
                              Shelf {loan.book_shelf_code} · {loan.book_isbn}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{loan.member_name}</p>
                        <p className="font-mono-tabular text-xs text-slate-500">
                          {loan.member_code} · {loan.member_tier}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                        {issuedDate}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                        {isReturned && loan.returned_at
                          ? `Returned ${new Date(loan.returned_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                            })}`
                          : dueDate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            isReturned
                              ? 'text-slate-600'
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
                      </td>
                      <td className="py-3 pr-5 pl-4 text-right whitespace-nowrap">
                        {!isReturned ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyLoanId === loan.id}
                              onClick={async () => {
                                setBusyLoanId(loan.id);
                                await onRenewLoan(loan.id);
                                setBusyLoanId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                            >
                              <CalendarPlus className="h-3 w-3" />
                              <span>+7d</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyLoanId === loan.id}
                              onClick={async () => {
                                setBusyLoanId(loan.id);
                                await onReturnLoan(loan.id);
                                setBusyLoanId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>{busyLoanId === loan.id ? 'Returning' : 'Return Book'}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
