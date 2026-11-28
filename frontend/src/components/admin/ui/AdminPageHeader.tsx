'use client';

import React from 'react';

interface AdminPageHeaderProps {
  title: string;
  description?: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  icon?: string;
  badge?: string | number;
  badgeLabel?: string;
  actions?: React.ReactNode;
}

export function AdminPageHeader({
  title,
  description,
  subtitle,
  breadcrumbs,
  icon = 'fa-sliders',
  badge,
  badgeLabel,
  actions,
}: AdminPageHeaderProps) {
  const displayDescription = description || subtitle;

  return (
    <header className="sticky top-0 z-20 px-6 lg:px-8 py-3.5 border-b border-gray-300 bg-white flex flex-wrap items-center justify-between gap-4 shrink-0">
      <div>
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1.5">
            {breadcrumbs.map((b, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className="text-gray-400">/</span>}
                {b.href ? (
                  <a href={b.href} className="hover:text-[#1f5400] transition-colors">
                    {b.label}
                  </a>
                ) : (
                  <span className="font-semibold text-gray-800">{b.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-none border border-gray-300 bg-gray-50 text-[#1f5400] flex items-center justify-center text-xs font-bold shrink-0">
            <i className={`fa-solid ${icon}`} />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm font-bold text-gray-900 uppercase tracking-wider [text-wrap:balance]">
                {title}
              </h1>
              {badge !== undefined && (
                <span className="text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-300 px-2 py-0.5 rounded-none tabular-nums">
                  {typeof badge === 'number' ? `${badge.toLocaleString()} ${badgeLabel || 'Records'}` : badge}
                </span>
              )}
            </div>
            {displayDescription && (
              <p className="text-xs text-gray-500 mt-0.5">
                {displayDescription}
              </p>
            )}
          </div>
        </div>
      </div>

      {actions && (
        <div className="flex items-center gap-2.5">
          {actions}
        </div>
      )}
    </header>
  );
}

