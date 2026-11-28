'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, BookCheck } from 'lucide-react';
import { TIER_BORROW_LIMITS, type Book, type Member } from '@/lib/types';

interface QuickIssueModalProps {
  open: boolean;
  initialBook: Book | null;
  books: Book[];
  members: Member[];
  onClose: () => void;
  onConfirmIssue: (payload: {
    book_id: number;
    member_id: number;
    loan_days: number;
    notes: string;
  }) => Promise<boolean>;
}

function QuickIssueForm({
  initialBook,
  availableBooks,
  activeMembers,
  onClose,
  onConfirmIssue,
}: {
  initialBook: Book | null;
  availableBooks: Book[];
  activeMembers: Member[];
  onClose: () => void;
  onConfirmIssue: QuickIssueModalProps['onConfirmIssue'];
}) {
  const [bookId, setBookId] = useState<number>(initialBook?.id ?? availableBooks[0]?.id ?? 0);
  const [memberId, setMemberId] = useState<number>(activeMembers[0]?.id ?? 0);
  const [loanDays, setLoanDays] = useState<number>(14);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookId || !memberId) return;
    setSubmitting(true);
    const ok = await onConfirmIssue({
      book_id: bookId,
      member_id: memberId,
      loan_days: loanDays,
      notes,
    });
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4">
      <div>
        <label className="block text-xs font-medium text-slate-700">Book Title</label>
        <select
          required
          value={bookId}
          onChange={(e) => setBookId(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
        >
          {availableBooks.length === 0 ? (
            <option value={0}>No copies currently available</option>
          ) : (
            availableBooks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title} ({b.available_copies}/{b.total_copies} · Shelf {b.shelf_code})
              </option>
            ))
          )}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700">Library Member</label>
        <select
          required
          value={memberId}
          onChange={(e) => setMemberId(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
        >
          {activeMembers.length === 0 ? (
            <option value={0}>No active members available</option>
          ) : (
            activeMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name} ({m.member_code} · {m.active_loans_count ?? 0}/
                {TIER_BORROW_LIMITS[m.membership_tier]})
              </option>
            ))
          )}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700">Loan Duration</label>
        <div className="mt-1 grid grid-cols-4 gap-2">
          {[7, 14, 21, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setLoanDays(d)}
              className={`rounded-lg border py-2 text-xs font-semibold tabular-nums transition-colors ${
                loanDays === d
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {d} Days
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700">
          Desk Notes (Optional)
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Condition check or seminar reserve..."
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
        />
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting || !bookId || !memberId}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <BookCheck className="h-3.5 w-3.5" />
          <span>{submitting ? 'Issuing...' : 'Confirm Issue'}</span>
        </button>
      </div>
    </form>
  );
}

export default function QuickIssueModal({
  open,
  initialBook,
  books,
  members,
  onClose,
  onConfirmIssue,
}: QuickIssueModalProps) {
  const availableBooks = books.filter((b) => b.available_copies > 0);
  const activeMembers = members.filter((m) => m.status === 'Active');

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Issue Book Loan
                </h3>
                <p className="text-xs text-slate-500">
                  Assign an available volume to an active library member.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <QuickIssueForm
              key={`issue-${initialBook?.id ?? 'default'}`}
              initialBook={initialBook}
              availableBooks={availableBooks}
              activeMembers={activeMembers}
              onClose={onClose}
              onConfirmIssue={onConfirmIssue}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
