'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  UserPlus,
  Users,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { TIER_BORROW_LIMITS, type Member, type MembershipTier } from '@/lib/types';

interface MembersViewProps {
  members: Member[];
  onAddMember: (payload: {
    full_name: string;
    email: string;
    phone: string;
    membership_tier: MembershipTier;
  }) => Promise<boolean>;
  onToggleStatus: (member: Member) => Promise<void>;
  onChangeTier: (memberId: number, tier: MembershipTier) => Promise<void>;
  onDeleteMember: (memberId: number) => Promise<void>;
}

export default function MembersView({
  members,
  onAddMember,
  onToggleStatus,
  onChangeTier,
  onDeleteMember,
}: MembersViewProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | MembershipTier>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Suspended'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    membership_tier: 'Standard' as MembershipTier,
  });

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (tierFilter !== 'all' && m.membership_tier !== tierFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.full_name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.member_code.toLowerCase().includes(q)
      );
    });
  }, [members, search, tierFilter, statusFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await onAddMember(form);
    setSubmitting(false);
    if (ok) {
      setShowAddModal(false);
      setForm({ full_name: '', email: '', phone: '', membership_tier: 'Standard' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member name, email, or card ID..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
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

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'Standard', 'Scholar', 'Faculty'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  tierFilter === tier
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tier === 'all' ? 'All Tiers' : tier}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'Active', 'Suspended'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? 'All Status' : st}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Register Member</span>
        </button>
      </div>

      {/* Members Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Users className="h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-900">No members match filters</p>
            <p className="mt-1 text-xs text-slate-500">
              Clear active filters or register a new library patron.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 pr-4 pl-5">Card ID</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3 text-right">Active Loans</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="py-3 pr-5 pl-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((member) => {
                  const limit = TIER_BORROW_LIMITS[member.membership_tier];
                  const activeCount = member.active_loans_count ?? 0;
                  const overdueCount = member.overdue_loans_count ?? 0;

                  return (
                    <tr key={member.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="py-3 pr-4 pl-5 font-mono-tabular text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {member.member_code}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{member.full_name}</p>
                        <p className="text-xs text-slate-500">
                          {member.email}
                          {member.phone ? ` · ${member.phone}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <select
                          value={member.membership_tier}
                          onChange={async (e) => {
                            setBusyId(member.id);
                            await onChangeTier(member.id, e.target.value as MembershipTier);
                            setBusyId(null);
                          }}
                          disabled={busyId === member.id}
                          aria-label={`Membership tier for ${member.full_name}`}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
                        >
                          <option value="Standard">Standard (3 max)</option>
                          <option value="Scholar">Scholar (6 max)</option>
                          <option value="Faculty">Faculty (10 max)</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="font-mono-tabular text-xs font-semibold text-slate-800">
                          {activeCount}/{limit}
                        </span>
                        {overdueCount > 0 && (
                          <span className="ml-2 text-xs font-medium text-red-700 tabular-nums">
                            · {overdueCount} overdue
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            member.status === 'Active' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {member.status === 'Active' ? (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5" />
                          )}
                          <span>{member.status}</span>
                        </span>
                      </td>
                      <td className="py-3 pr-5 pl-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === member.id}
                            onClick={async () => {
                              setBusyId(member.id);
                              await onToggleStatus(member);
                              setBusyId(null);
                            }}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            {member.status === 'Active' ? 'Suspend' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            disabled={activeCount > 0 || busyId === member.id}
                            title={
                              activeCount > 0
                                ? 'Cannot remove member with active loans'
                                : 'Delete member'
                            }
                            onClick={async () => {
                              setBusyId(member.id);
                              await onDeleteMember(member.id);
                              setBusyId(null);
                            }}
                            className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-red-200 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

      {/* Add Member Modal */}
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
              className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Register Library Member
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
                <div>
                  <label className="block text-xs font-medium text-slate-700">Full Name</label>
                  <input
                    required
                    type="text"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="Aria Montgomery"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Email Address</label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="aria@athenaeum.edu"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+1 (415) 555-0194"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Membership Tier
                  </label>
                  <select
                    value={form.membership_tier}
                    onChange={(e) =>
                      setForm({ ...form, membership_tier: e.target.value as MembershipTier })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="Standard">Standard — up to 3 active loans</option>
                    <option value="Scholar">Scholar — up to 6 active loans</option>
                    <option value="Faculty">Faculty — up to 10 active loans</option>
                  </select>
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
                    {submitting ? 'Registering...' : 'Issue Library Card'}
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
