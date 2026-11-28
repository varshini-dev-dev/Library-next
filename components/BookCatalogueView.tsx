'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Plus,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowUpDown,
} from 'lucide-react';
import { BOOK_CATEGORIES, SHELF_CODES, type Book } from '@/lib/types';

interface BookCatalogueViewProps {
  books: Book[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  availabilityFilter: 'all' | 'available' | 'checked_out';
  onAvailabilityChange: (val: 'all' | 'available' | 'checked_out') => void;
  onSelectBook: (book: Book) => void;
  onQuickIssue: (book: Book) => void;
  onAddBook: (payload: {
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
  }) => Promise<boolean>;
}

const SPINE_SWATCHES = [
  '#1E3A5F',
  '#8B2635',
  '#14532D',
  '#3B2F63',
  '#7C2D12',
  '#0F4C5C',
  '#1E293B',
  '#78350F',
];

export default function BookCatalogueView({
  books,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  availabilityFilter,
  onAvailabilityChange,
  onSelectBook,
  onQuickIssue,
  onAddBook,
}: BookCatalogueViewProps) {
  const [sortBy, setSortBy] = useState<'title' | 'year' | 'available' | 'shelf'>('title');
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    author: '',
    isbn: '',
    category: BOOK_CATEGORIES[0] as string,
    published_year: 2024,
    shelf_code: SHELF_CODES[0] as string,
    spine_color: SPINE_SWATCHES[0],
    pages: 320,
    description: '',
    total_copies: 3,
  });

  const sortedBooks = React.useMemo(() => {
    const list = [...books];
    if (sortBy === 'year') {
      list.sort((a, b) => b.published_year - a.published_year);
    } else if (sortBy === 'available') {
      list.sort((a, b) => b.available_copies - a.available_copies);
    } else if (sortBy === 'shelf') {
      list.sort((a, b) => a.shelf_code.localeCompare(b.shelf_code));
    } else {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [books, sortBy]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await onAddBook(form);
    setSubmitting(false);
    if (ok) {
      setShowAddModal(false);
      setForm({
        title: '',
        author: '',
        isbn: '',
        category: BOOK_CATEGORIES[0],
        published_year: 2024,
        shelf_code: SHELF_CODES[0],
        spine_color: SPINE_SWATCHES[0],
        pages: 320,
        description: '',
        total_copies: 3,
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search title, author, ISBN, or shelf..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {BOOK_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {/* Availability Segmented Control */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'available', label: 'Available' },
                { id: 'checked_out', label: 'Checked Out' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onAvailabilityChange(opt.id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  availabilityFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort books"
              className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="title">Sort: Title</option>
              <option value="shelf">Sort: Shelf</option>
              <option value="year">Sort: Year</option>
              <option value="available">Sort: Availability</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Book</span>
          </button>
        </div>
      </div>

      {/* Catalogue Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {sortedBooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <BookOpen className="h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-900">No matching books found</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Try adjusting your search query, category filter, or add a new title to the collection.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryChange('all');
                onAvailabilityChange('all');
              }}
              className="mt-4 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 pr-4 pl-5">Title & Author</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">ISBN</th>
                  <th className="px-4 py-3">Shelf</th>
                  <th className="px-4 py-3 text-right">Year</th>
                  <th className="px-4 py-3 text-right">Copies</th>
                  <th className="py-3 pr-5 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sortedBooks.map((book) => {
                  const isAvailable = book.available_copies > 0;
                  return (
                    <tr
                      key={book.id}
                      onClick={() => onSelectBook(book)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/90"
                    >
                      <td className="py-3 pr-4 pl-5">
                        <div className="flex items-center gap-3">
                          <span
                            className="h-8 w-2 shrink-0 rounded-sm"
                            style={{ backgroundColor: book.spine_color }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">
                              {book.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">{book.author}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {book.category}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                        {book.isbn}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs font-medium text-slate-800 whitespace-nowrap">
                        {book.shelf_code}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-xs text-slate-600">
                        {book.published_year}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
                            isAvailable ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {isAvailable ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {book.available_copies}/{book.total_copies}
                          </span>
                        </span>
                      </td>
                      <td
                        className="py-3 pr-5 pl-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectBook(book)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            3D Inspect
                          </button>
                          <button
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => onQuickIssue(book)}
                            className="rounded-md bg-emerald-800 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                          >
                            Issue
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Book Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="fixed inset-0 bg-slate-900/40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Add Book to Catalogue
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">Title</label>
                    <input
                      required
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="e.g. The Timeless Way of Building"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Author</label>
                    <input
                      required
                      type="text"
                      value={form.author}
                      onChange={(e) => setForm({ ...form, author: e.target.value })}
                      placeholder="Christopher Alexander"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">ISBN</label>
                    <input
                      required
                      type="text"
                      value={form.isbn}
                      onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                      placeholder="978-0-1950-2402-9"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      {BOOK_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Shelf Code</label>
                    <select
                      value={form.shelf_code}
                      onChange={(e) => setForm({ ...form, shelf_code: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      {SHELF_CODES.map((s) => (
                        <option key={s} value={s}>
                          Shelf {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Published Year
                    </label>
                    <input
                      required
                      type="number"
                      min={1400}
                      max={2100}
                      value={form.published_year}
                      onChange={(e) => setForm({ ...form, published_year: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Total Copies
                    </label>
                    <input
                      required
                      type="number"
                      min={1}
                      max={200}
                      value={form.total_copies}
                      onChange={(e) => setForm({ ...form, total_copies: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      3D Binding Color
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      {SPINE_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setForm({ ...form, spine_color: hex })}
                          aria-label={`Select spine color ${hex}`}
                          className={`h-6 w-6 rounded-md transition-transform ${
                            form.spine_color === hex
                              ? 'scale-110 ring-2 ring-slate-900 ring-offset-2'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Synopsis (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Brief catalogue summary..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                  >
                    {submitting ? 'Adding Volume...' : 'Save to Catalogue'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
