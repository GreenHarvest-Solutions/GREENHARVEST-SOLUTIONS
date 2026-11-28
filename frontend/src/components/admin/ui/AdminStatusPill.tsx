'use client';

import React from 'react';

export type StatusVariant =
  | 'success'
  | 'pending'
  | 'error'
  | 'info'
  | 'neutral'
  | 'active'
  | 'suspended'
  | 'in_transit'
  | 'breached'
  | 'optimal'
  | 'approved'
  | 'rejected'
  | 'draft';

interface AdminStatusPillProps {
  status: string;
  variant?: StatusVariant;
  icon?: string;
  className?: string;
}

export function AdminStatusPill({
  status,
  variant,
  icon,
  className = '',
}: AdminStatusPillProps) {
  const normalized = (variant || status || 'neutral').toLowerCase().replace(/[\s-]+/g, '_');

  let dotClass = 'bg-gray-400';
  let textClass = 'text-gray-600';

  if (
    ['success', 'active', 'approved', 'verified', 'optimal', 'completed', 'delivered'].includes(
      normalized
    )
  ) {
    dotClass = 'bg-[#10B981]';
    textClass = 'text-emerald-800';
  } else if (
    ['pending', 'under_review', 'review', 'loading', 'draft', 'changes_requested'].includes(normalized)
  ) {
    dotClass = 'bg-amber-500';
    textClass = 'text-amber-700';
  } else if (
    ['error', 'suspended', 'banned', 'rejected', 'breached', 'temp_breach', 'cancelled', 'failed'].includes(
      normalized
    )
  ) {
    dotClass = 'bg-rose-600';
    textClass = 'text-rose-700';
  } else if (
    ['info', 'in_transit', 'rerouted', 'provisional', 'sent'].includes(normalized)
  ) {
    dotClass = 'bg-blue-600';
    textClass = 'text-blue-700';
  }

  // Format label: capitalize and replace underscores with spaces
  const displayLabel = status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${textClass} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
      <span>{displayLabel}</span>
    </span>
  );
}

