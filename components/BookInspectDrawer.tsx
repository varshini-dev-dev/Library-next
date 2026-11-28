'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  BookCheck,
  Trash2,
  MapPin,
  Hash,
  Calendar,
  FileText,
  RotateCcw,
} from 'lucide-react';
import type { Book, LoanRecord } from '@/lib/types';
import Book3DModalPreview from './three/Book3DModalPreview';

interface BookInspectDrawerProps {
  book: Book | null;
  loans: LoanRecord[];
  onClose: () => void;
  onIssueBook: (book: Book) => void;
  onReturnLoan: (loanId: number) => Promise<void>;
  onDeleteBook: (bookId: number) => Promise<void>;
  onUpdateCopies: (bookId: number, totalCopies: number) => Promise<void>;
}

export default function BookInspectDrawer({
  book,
  loans,
  onClose,
  onIssueBook,
  onReturnLoan,
  onDeleteBook,
  onUpdateCopies,
}: BookInspectDrawerProps) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteForId, setConfirmDeleteForId] = useState<number | null>(null);
  const [copyDraft, setCopyDraft] = useState<{ bookId: number; value: number } | null>(null);
  const [savingCopies, setSavingCopies] = useState(false);

  const confirmDelete = book ? confirmDeleteForId === book.id : false;
  const copyCount = book
    ? copyDraft && copyDraft.bookId === book.id
      ? copyDraft.value
      : book.total_copies
    : 1;

  const activeBookLoans = book
    ? loans.filter((l) => l.book_id === book.id && l.status !== 'Returned')
    : [];

  return (
    <AnimatePresence>
      {book && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {book.category} · Shelf {book.shelf_code}
                </p>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Volume Inspection
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close inspection drawer"
                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* 3D Interactive Hardcover Specimen */}
              <Book3DModalPreview book={book} />

              <div>
                <h3 className="font-display text-xl font-semibold leading-snug text-slate-900">
                  {book.title}
                </h3>
                <p className="mt-1 text-sm font-medium text-slate-600">{book.author}</p>
                {book.description && (
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {book.description}
                  </p>
                )}
              </div>

              {/* Clean Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 border-y border-slate-200 py-4 text-sm">
                <div className="flex items-center gap-2 text-slate-600">
                  <Hash className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="font-mono-tabular text-xs">{book.isbn}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="font-mono-tabular text-xs">Shelf {book.shelf_code}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="tabular-nums text-xs">Published {book.published_year}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="tabular-nums text-xs">{book.pages} pages</span>
                </div>
              </div>

              {/* Availability & Copy Inventory */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Shelf Inventory</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                    {book.available_copies} of {book.total_copies} copies available
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="total-copies-input" className="text-xs text-slate-600">
                    Total
                  </label>
                  <input
                    id="total-copies-input"
                    type="number"
                    min={Math.max(1, book.total_copies - book.available_copies)}
                    max={200}
                    value={copyCount}
                    onChange={(e) =>
                      setCopyDraft({ bookId: book.id, value: Number(e.target.value) })
                    }
                    className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono-tabular text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                  {copyCount !== book.total_copies && (
                    <button
                      type="button"
                      disabled={savingCopies}
                      onClick={async () => {
                        setSavingCopies(true);
                        await onUpdateCopies(book.id, copyCount);
                        setCopyDraft(null);
                        setSavingCopies(false);
                      }}
                      className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {savingCopies ? 'Saving' : 'Save'}
                    </button>
                  )}
                </div>
              </div>

              {/* Active Loans on this Title */}
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-900">
                    Active Borrowers ({activeBookLoans.length})
                  </h4>
                </div>
                {activeBookLoans.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    All copies are currently resting on shelf {book.shelf_code}.
                  </p>
                ) : (
                  <div className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {activeBookLoans.map((loan) => (
                      <div
                        key={loan.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {loan.member_name}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-500">
                            {loan.member_code} · Due{' '}
                            {new Date(loan.due_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                            })}
                            {loan.status === 'Overdue' ? ' · Overdue' : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === loan.id}
                          onClick={async () => {
                            setBusyId(loan.id);
                            await onReturnLoan(loan.id);
                            setBusyId(null);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>{busyId === loan.id ? 'Returning' : 'Return'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteForId(book.id)}
                  disabled={activeBookLoans.length > 0}
                  title={
                    activeBookLoans.length > 0
                      ? 'Return all active copies before deleting'
                      : 'Remove book from catalogue'
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDeleteBook(book.id)}
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteForId(null)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={book.available_copies <= 0}
                onClick={() => onIssueBook(book)}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                <BookCheck className="h-4 w-4" />
                <span>
                  {book.available_copies > 0 ? 'Issue Copy' : 'All Copies Issued'}
                </span>
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
