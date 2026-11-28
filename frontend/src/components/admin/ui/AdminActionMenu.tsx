'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { MoreVertical } from 'lucide-react';

export interface AdminActionItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  disabled?: boolean;
  hidden?: boolean;
  dividerBefore?: boolean;
}

interface AdminActionMenuProps {
  items: AdminActionItem[];
  align?: 'left' | 'right';
  label?: string;
}

const variantClasses: Record<NonNullable<AdminActionItem['variant']>, string> = {
  default: 'text-gray-700 hover:bg-gray-100',
  primary: 'text-[#007a6c] hover:bg-emerald-50 font-medium',
  success: 'text-emerald-700 hover:bg-emerald-50 font-medium',
  warning: 'text-amber-700 hover:bg-amber-50 font-medium',
  danger: 'text-rose-600 hover:bg-rose-50 font-medium',
};

export function AdminActionMenu({ items, align = 'right', label = 'Row actions' }: AdminActionMenuProps) {
  const visibleItems = items.filter((item) => !item.hidden);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean }>({
    top: 0,
    left: 0,
    openUp: false,
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const menuWidth = 200;
    const estimatedHeight = Math.min(visibleItems.length * 38 + 16, 320);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    const left =
      align === 'right'
        ? Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8))
        : Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));

    const top = openUp ? rect.top - 4 : rect.bottom + 4;
    setCoords({ top, left, openUp });
  }, [align, visibleItems.length]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleScrollOrResize = () => setOpen(false);

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, updatePosition]);

  if (visibleItems.length === 0) {
    return <span className="text-xs text-gray-400">—</span>;
  }

  return (
    <div
      className="relative inline-flex items-center justify-end"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="p-1.5 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-100 border border-transparent hover:border-gray-200 transition-colors focus:outline-none focus:ring-2 focus:ring-[#007a6c]/30 cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: coords.openUp ? undefined : coords.top,
            bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
            left: coords.left,
            width: 200,
          }}
          className="z-50 bg-white border border-gray-200 rounded-lg shadow-lg py-1.5 text-left"
        >
          {visibleItems.map((item, idx) => {
            const cls = `w-full px-3 py-2 text-xs flex items-center gap-2 transition-colors text-left cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              variantClasses[item.variant || 'default']
            }`;

            const content = (
              <>
                {item.icon && <span className="shrink-0 flex items-center">{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </>
            );

            return (
              <React.Fragment key={`${item.label}-${idx}`}>
                {item.dividerBefore && idx > 0 && (
                  <div className="my-1 border-t border-gray-100" />
                )}
                {item.href ? (
                  <Link
                    href={item.href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className={cls}
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false);
                      item.onClick?.();
                    }}
                    className={cls}
                  >
                    {content}
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
