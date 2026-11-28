'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { api } from '@/lib/api';
import type { Product } from '@/types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/contexts/CartContext';

type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

export default function BuyerDashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [loading, setLoading] = useState(true);
  const [addedId, setAddedId] = useState<number | null>(null);
  const router = useRouter();
  const { cart, toggleCart, addToCart } = useCart();

  // Filter & view states
  const [searchQuery, setSearchQuery] = useState('');
  const [priceLimit, setPriceLimit] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [organicOnly, setOrganicOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsProfileOpen(false);
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const loadData = async () => {
    try {
      const [productsRes, userRes, notifRes, catRes] = await Promise.all([
        api.getProducts().catch(() => ({ products: [] })),
        api.getUserProfile().catch((err) => {
          console.error('Profile error:', err);
          return { user: null };
        }),
        api.getNotifications().catch(() => ({ notifications: [] })),
        api.getCategories().catch(() => ({ categories: [] })),
      ]);
      const loadedProducts = productsRes.products || [];
      setProducts(loadedProducts);
      setUser(userRes.user || null);
      setNotifications(notifRes.notifications || []);
      setCategories(catRes.categories || []);
    } catch (error) {
      console.error('Failed to load data', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    window.location.href = '/login';
  };

  const maxPrice = useMemo(() => {
    if (products.length === 0) return 1000;
    return Math.max(100, Math.ceil(Math.max(...products.map((p) => Number(p.price) || 0)) * 1.1));
  }, [products]);

  const effectivePriceLimit = priceLimit !== null ? Math.min(priceLimit, maxPrice) : maxPrice;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p: any) => {
      const matchSearch =
        !q ||
        (p.name?.toLowerCase() || '').includes(q) ||
        (p.category_name?.toLowerCase() || '').includes(q) ||
        (p.farmer_name?.toLowerCase() || '').includes(q) ||
        (p.farm_location?.toLowerCase() || '').includes(q);
      const matchPrice = (Number(p.price) || 0) <= effectivePriceLimit;
      const matchCategory = selectedCategory
        ? p.category_id?.toString() === selectedCategory ||
          p.category?.name === selectedCategory ||
          p.category_name === selectedCategory
        : true;
      const matchOrganic = organicOnly ? Boolean(p.is_organic) : true;
      const matchStock = inStockOnly ? Number(p.stock || 0) > 0 : true;
      return matchSearch && matchPrice && matchCategory && matchOrganic && matchStock;
    });

    return [...list].sort((a: any, b: any) => {
      switch (sortBy) {
        case 'price_asc':
          return Number(a.price || 0) - Number(b.price || 0);
        case 'price_desc':
          return Number(b.price || 0) - Number(a.price || 0);
        case 'name_asc':
          return String(a.name || '').localeCompare(String(b.name || ''));
        case 'newest':
        default:
          return Number(b.id || 0) - Number(a.id || 0);
      }
    });
  }, [products, searchQuery, effectivePriceLimit, selectedCategory, organicOnly, inStockOnly, sortBy]);

  const unreadCount = notifications.filter((n) => n.status === 'unread' || !n.is_read).length;

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== null ||
    effectivePriceLimit < maxPrice ||
    organicOnly ||
    inStockOnly ||
    sortBy !== 'newest';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory(null);
    setPriceLimit(null);
    setOrganicOnly(false);
    setInStockOnly(false);
    setSortBy('newest');
  };

  const handleQuickAdd = (e: React.MouseEvent, productId: number) => {
    e.stopPropagation();
    addToCart(productId);
    setAddedId(productId);
    setTimeout(() => {
      setAddedId((prev) => (prev === productId ? null : prev));
    }, 1200);
  };

  const selectedCategoryLabel = useMemo(() => {
    if (!selectedCategory) return null;
    const found = categories.find(
      (c) =>
        (c.id?.toString() || c.category_id?.toString() || c.category_name || c.name) ===
        selectedCategory
    );
    return found ? found.category_name || found.name : selectedCategory;
  }, [categories, selectedCategory]);

  const filterSidebarContent = (
    <div className="bg-white border border-gray-300 divide-y divide-gray-200">
      {/* Filter Header */}
      <div className="px-4 py-3.5 flex items-center justify-between bg-gray-50/70">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-[#1f5400]">tune</span>
          <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">Filters</h4>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-[#1f5400] hover:underline cursor-pointer"
          >
            Reset All
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h5 className="font-bold text-gray-800 text-xs uppercase tracking-wider">Category</h5>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className="text-[11px] font-semibold text-[#1f5400] hover:underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <label className="flex items-center justify-between cursor-pointer py-1">
            <div className="flex items-center gap-2.5">
              <input
                type="radio"
                name="category"
                checked={selectedCategory === null}
                onChange={() => setSelectedCategory(null)}
                className="w-3.5 h-3.5 accent-[#1f5400]"
              />
              <span
                className={`text-xs ${
                  selectedCategory === null ? 'text-gray-900 font-bold' : 'text-gray-600 font-medium'
                }`}
              >
                All Produce
              </span>
            </div>
            <span className="text-[11px] text-gray-400 tabular-nums">{products.length}</span>
          </label>
          {categories.map((category) => {
            const catVal =
              category.id?.toString() ||
              category.category_id?.toString() ||
              category.category_name ||
              category.name;
            const catLabel = category.category_name || category.name;
            const isSelected = selectedCategory === catVal;
            return (
              <label key={catVal} className="flex items-center justify-between cursor-pointer py-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="radio"
                    name="category"
                    checked={isSelected}
                    onChange={() => setSelectedCategory(catVal)}
                    className="w-3.5 h-3.5 accent-[#1f5400] shrink-0"
                  />
                  <span
                    className={`text-xs truncate ${
                      isSelected ? 'text-gray-900 font-bold' : 'text-gray-600 font-medium'
                    }`}
                  >
                    {catLabel}
                  </span>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Price Ceiling Filter */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h5 className="font-bold text-gray-800 text-xs uppercase tracking-wider">Max Price</h5>
          <span className="text-xs font-bold text-[#1f5400] tabular-nums">
            ETB {effectivePriceLimit.toLocaleString()}
          </span>
        </div>

        <input
          type="range"
          min="0"
          max={maxPrice}
          value={effectivePriceLimit}
          onChange={(e) => setPriceLimit(Number(e.target.value))}
          className="w-full h-1.5 bg-gray-200 appearance-none outline-none accent-[#1f5400] cursor-pointer"
        />

        <div className="flex justify-between text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-2 mb-3">
          <span>ETB 0</span>
          <span>ETB {maxPrice.toLocaleString()}</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="bg-gray-50 border border-gray-200 px-2.5 py-1.5">
            <span className="text-[10px] text-gray-400 uppercase block">Min</span>
            <p className="text-xs font-bold text-gray-700 tabular-nums">ETB 0</p>
          </div>
          <div className="bg-gray-50 border border-gray-200 px-2.5 py-1.5">
            <span className="text-[10px] text-gray-400 uppercase block">Ceiling</span>
            <p className="text-xs font-bold text-[#1f5400] tabular-nums">
              ETB {effectivePriceLimit.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Quality & Availability */}
      <div className="p-4 space-y-2.5">
        <h5 className="font-bold text-gray-800 text-xs uppercase tracking-wider mb-2">
          Attributes
        </h5>
        <label className="flex items-center gap-2.5 cursor-pointer py-0.5">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#1f5400]"
          />
          <span className="text-xs font-medium text-gray-700">In Stock Only</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer py-0.5">
          <input
            type="checkbox"
            checked={organicOnly}
            onChange={(e) => setOrganicOnly(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#1f5400]"
          />
          <span className="text-xs font-medium text-gray-700">Certified Organic</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col text-gray-900">
      {/* ════════════════ STICKY TOP HEADER BAR ════════════════ */}
      <header className="bg-white border-b border-gray-300 sticky top-0 z-40">
        <div className="h-16 px-4 md:px-8 flex items-center justify-between gap-4 max-w-[1480px] mx-auto">
          {/* Logo */}
          <Link
            href="/"
            className="text-xl font-bold text-[#1f5400] flex items-center gap-2 tracking-tight shrink-0"
          >
            <span className="material-symbols-outlined text-[26px]">eco</span>
            <span className="tracking-wider uppercase text-sm font-extrabold">GreenHarvest</span>
          </Link>

          {/* Search Bar (Desktop) */}
          <div className="hidden md:flex flex-1 max-w-2xl relative">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-[20px]">
              search
            </span>
            <input
              type="text"
              placeholder="Search fresh produce, crops, farms, or regions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-11 pr-9 bg-white border border-gray-300 focus:outline-none focus:border-[#1f5400] transition-colors text-xs font-medium text-gray-900 placeholder-gray-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label="Clear search"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>

          {/* Quick Nav & Account Controls */}
          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setShowMobileSearch((v) => !v)}
              className="md:hidden p-2 border border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer"
              aria-label="Toggle search"
            >
              <span className="material-symbols-outlined text-[20px]">search</span>
            </button>

            <Link
              href="/buyer/orders"
              className="hidden lg:inline-flex items-center gap-1.5 h-9 px-3 border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px] text-[#1f5400]">
                local_shipping
              </span>
              <span>Orders</span>
            </Link>

            <Link
              href="/buyer/addresses"
              className="hidden xl:inline-flex items-center gap-1.5 h-9 px-3 border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px] text-[#1f5400]">
                location_on
              </span>
              <span>Addresses</span>
            </Link>

            {/* Cart Button */}
            <button
              type="button"
              onClick={toggleCart}
              className="relative h-9 px-3 border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-[#1f5400]">
                shopping_cart
              </span>
              <span className="hidden sm:inline">Cart</span>
              {cart.length > 0 && (
                <span className="px-1.5 py-0.5 bg-[#1f5400] text-white text-[10px] font-bold tabular-nums">
                  {cart.length}
                </span>
              )}
            </button>

            {/* Notifications */}
            <div className="relative hidden sm:block" ref={notifRef}>
              <button
                type="button"
                onClick={() => setIsNotifOpen((v) => !v)}
                className="relative h-9 w-9 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <span className="material-symbols-outlined text-[18px]">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-gray-300 shadow-xl z-50 divide-y divide-gray-200">
                  <div className="px-3.5 py-2.5 bg-gray-50 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-800">
                      Notifications
                    </span>
                    <span className="text-[11px] text-gray-500 tabular-nums">
                      {unreadCount} unread
                    </span>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-gray-400 text-center py-6">No notifications yet</p>
                    ) : (
                      notifications.slice(0, 6).map((n: any, idx: number) => (
                        <div key={n.id || idx} className="px-3.5 py-2.5 text-xs hover:bg-gray-50">
                          <p className="font-semibold text-gray-800 line-clamp-1">
                            {n.title || 'Order Update'}
                          </p>
                          <p className="text-gray-500 mt-0.5 line-clamp-2">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setIsProfileOpen((v) => !v)}
                className="h-9 px-2.5 border border-gray-300 bg-white hover:bg-gray-50 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <div className="w-6 h-6 bg-[#1f5400] text-white flex items-center justify-center font-bold text-[10px] uppercase">
                  {user?.name?.substring(0, 2) || 'GH'}
                </div>
                <div className="hidden lg:block text-left leading-tight">
                  <p className="text-xs font-bold text-gray-800 truncate max-w-[110px]">
                    {user?.name || 'Buyer'}
                  </p>
                </div>
                <span
                  className={`material-symbols-outlined text-[16px] text-gray-400 transition-transform ${
                    isProfileOpen ? 'rotate-180' : ''
                  }`}
                >
                  expand_more
                </span>
              </button>

              {isProfileOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-gray-300 shadow-xl py-1 z-50 divide-y divide-gray-200">
                  <div className="px-3.5 py-2.5 bg-gray-50">
                    <p className="text-xs font-bold text-gray-900 truncate">
                      {user?.name || 'Buyer Account'}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">{user?.email || ''}</p>
                  </div>
                  <div className="py-1">
                    <Link
                      href="/buyer/profile"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-[#1f5400]"
                    >
                      <span className="material-symbols-outlined text-[16px]">person</span>
                      My Profile
                    </Link>
                    <Link
                      href="/buyer/orders"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-[#1f5400]"
                    >
                      <span className="material-symbols-outlined text-[16px]">local_shipping</span>
                      My Orders
                    </Link>
                    <Link
                      href="/buyer/addresses"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-[#1f5400]"
                    >
                      <span className="material-symbols-outlined text-[16px]">location_on</span>
                      Saved Addresses
                    </Link>
                    <Link
                      href="/buyer/substitutions"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-[#1f5400]"
                    >
                      <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                      Substitutions
                    </Link>
                    <Link
                      href="/buyer/settings"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-[#1f5400]"
                    >
                      <span className="material-symbols-outlined text-[16px]">settings</span>
                      Settings
                    </Link>
                  </div>
                  <div className="py-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">logout</span>
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Search Bar */}
        {showMobileSearch && (
          <div className="md:hidden px-4 pb-3 border-t border-gray-200 pt-3 bg-white">
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search fresh produce..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-9 pr-3 bg-white border border-gray-300 focus:outline-none focus:border-[#1f5400] text-xs"
              />
            </div>
          </div>
        )}
      </header>

      {/* ════════════════ MAIN MARKETPLACE WORKBENCH ════════════════ */}
      <main className="flex-1 max-w-[1480px] mx-auto w-full px-4 md:px-8 py-6 flex flex-col gap-5">
        {/* Top Breadcrumb + Title + Quick Action Strip */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-gray-200 pb-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1.5 font-medium">
              <Link href="/" className="hover:text-[#1f5400]">
                Home
              </Link>
              <span>/</span>
              <span className="text-gray-800 font-semibold">Marketplace</span>
              {selectedCategoryLabel && (
                <>
                  <span>/</span>
                  <span className="text-[#1f5400] font-semibold">{selectedCategoryLabel}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-lg md:text-xl font-bold text-gray-900 uppercase tracking-wider">
                Fresh Produce Marketplace
              </h1>
              <span className="text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-300 px-2 py-0.5 tabular-nums">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'listing' : 'listings'}
              </span>
            </div>
          </div>

          {/* Sort + View Controls */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              className="lg:hidden h-9 px-3 border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800 flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">tune</span>
              <span>Filters</span>
            </button>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 hidden sm:inline">
                Sort:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-9 bg-white border border-gray-300 px-2.5 text-xs font-semibold text-gray-800 focus:outline-none focus:border-[#1f5400]"
              >
                <option value="newest">Newest Harvest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>

            <div className="flex border border-gray-300 bg-white">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`h-9 w-9 flex items-center justify-center transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#1f5400] text-white'
                    : 'text-gray-500 hover:bg-gray-50'
                }`}
                aria-label="Grid view"
              >
                <span className="material-symbols-outlined text-[18px]">grid_view</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`h-9 w-9 flex items-center justify-center border-l border-gray-300 transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#1f5400] text-white'
                    : 'text-gray-500 hover:bg-gray-50'
                }`}
                aria-label="List view"
              >
                <span className="material-symbols-outlined text-[18px]">view_list</span>
              </button>
            </div>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Active:
            </span>
            {searchQuery.trim() && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 border border-gray-300 text-gray-800 font-medium">
                Search: &ldquo;{searchQuery.trim()}&rdquo;
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  ×
                </button>
              </span>
            )}
            {selectedCategoryLabel && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 border border-gray-300 text-gray-800 font-medium">
                Category: {selectedCategoryLabel}
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  ×
                </button>
              </span>
            )}
            {effectivePriceLimit < maxPrice && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 border border-gray-300 text-gray-800 font-medium">
                Max ETB {effectivePriceLimit.toLocaleString()}
                <button
                  type="button"
                  onClick={() => setPriceLimit(null)}
                  className="text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  ×
                </button>
              </span>
            )}
            {organicOnly && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                Certified Organic
                <button
                  type="button"
                  onClick={() => setOrganicOnly(false)}
                  className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
                >
                  ×
                </button>
              </span>
            )}
            {inStockOnly && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 border border-gray-300 text-gray-800 font-medium">
                In Stock Only
                <button
                  type="button"
                  onClick={() => setInStockOnly(false)}
                  className="text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  ×
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-bold text-[#1f5400] hover:underline ml-1 cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Mobile Filters Collapsible */}
        {showMobileFilters && <div className="lg:hidden">{filterSidebarContent}</div>}

        <div className="flex gap-6 items-start">
          {/* Left Filters Sidebar */}
          <aside className="w-64 shrink-0 hidden lg:block sticky top-20">
            {filterSidebarContent}
          </aside>

          {/* Product Grid / List Area */}
          <section className="flex-1 min-w-0" id="products-section">
            {loading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="border border-gray-200 bg-white p-3 space-y-3 animate-pulse"
                  >
                    <div className="w-full aspect-[4/3] bg-gray-100" />
                    <div className="h-3 bg-gray-100 w-1/2" />
                    <div className="h-4 bg-gray-100 w-3/4" />
                    <div className="h-8 bg-gray-100 w-full" />
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="border border-gray-300 bg-white p-12 text-center">
                <span className="material-symbols-outlined text-4xl text-gray-300 block mb-2">
                  inventory_2
                </span>
                <p className="text-sm font-bold text-gray-800">No matching produce found</p>
                <p className="text-xs text-gray-500 mt-1">
                  Try adjusting your search query, category, or price ceiling.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-4 px-4 py-2 bg-[#1f5400] hover:bg-[#173f00] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : viewMode === 'list' ? (
              <div className="border border-gray-300 bg-white divide-y divide-gray-200">
                {filteredProducts.map((product: any) => {
                  const stockNum = Number(product.stock || 0);
                  const isOut = stockNum <= 0;
                  const isLow = stockNum > 0 && stockNum <= 12;
                  const isAdded = addedId === product.id;

                  return (
                    <div
                      key={product.id}
                      onClick={() => router.push(`/buyer/product/${product.id}`)}
                      className="group flex flex-wrap sm:flex-nowrap items-center gap-4 p-4 hover:bg-gray-50/80 transition-colors cursor-pointer"
                    >
                      <div className="w-20 h-20 border border-gray-200 bg-gray-50 shrink-0 overflow-hidden">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-2xl">
                            🥦
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            {product.category_name || 'Produce'}
                          </span>
                          {product.is_organic && (
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5">
                              Organic
                            </span>
                          )}
                          {product.grade && (
                            <span className="text-[10px] font-semibold text-gray-600 bg-gray-100 px-1.5 py-0.5">
                              {product.grade}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-gray-900 group-hover:text-[#1f5400] transition-colors truncate">
                          {product.name}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                          {product.farmer_name ? `${product.farmer_name} · ` : ''}
                          {product.farm_location || product.description || 'Verified Farm Origin'}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 ml-auto">
                        <div className="text-right">
                          <p className="text-sm font-bold text-[#1f5400] tabular-nums">
                            ETB {Number(product.price).toFixed(2)}
                            <span className="text-[11px] font-medium text-gray-400">
                              /{product.unit || 'kg'}
                            </span>
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isOut
                                ? 'text-rose-700'
                                : isLow
                                ? 'text-amber-700'
                                : 'text-emerald-800'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isOut ? 'bg-rose-600' : isLow ? 'bg-amber-500' : 'bg-[#10B981]'
                              }`}
                            />
                            {isOut
                              ? 'Out of stock'
                              : isLow
                              ? `${stockNum} left`
                              : `${stockNum} in stock`}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isOut}
                          onClick={(e) => handleQuickAdd(e, product.id)}
                          className={`h-9 px-3.5 text-xs font-bold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            isAdded
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-[#1f5400] hover:bg-[#173f00] text-white border-[#1f5400]'
                          }`}
                        >
                          {isAdded ? 'Added ✓' : 'Add to Cart'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredProducts.map((product: any) => {
                  const stockNum = Number(product.stock || 0);
                  const isOut = stockNum <= 0;
                  const isLow = stockNum > 0 && stockNum <= 12;
                  const isAdded = addedId === product.id;

                  return (
                    <div
                      key={product.id}
                      onClick={() => router.push(`/buyer/product/${product.id}`)}
                      className="group bg-white border border-gray-300 hover:border-[#1f5400] flex flex-col transition-colors cursor-pointer"
                    >
                      {/* Image Container */}
                      <div className="w-full aspect-[4/3] bg-gray-50 overflow-hidden relative border-b border-gray-200">
                        <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
                          {product.is_organic && (
                            <span className="bg-[#1f5400] text-white text-[10px] font-bold px-2 py-0.5 uppercase tracking-wider">
                              Organic
                            </span>
                          )}
                          {product.grade && (
                            <span className="bg-white/95 text-gray-800 border border-gray-300 text-[10px] font-bold px-1.5 py-0.5">
                              {product.grade}
                            </span>
                          )}
                        </div>
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-4xl bg-gray-50">
                            🥦
                          </div>
                        )}
                      </div>

                      {/* Details */}
                      <div className="p-3.5 flex-1 flex flex-col">
                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1 truncate">
                          {product.category_name || product.farmer_name || 'Verified Produce'}
                        </p>
                        <h3 className="text-sm font-bold text-gray-900 leading-snug line-clamp-1 group-hover:text-[#1f5400] transition-colors">
                          {product.name}
                        </h3>
                        {product.farm_location && (
                          <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                            {product.farm_location}
                          </p>
                        )}

                        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                          <div>
                            <span className="text-sm font-bold text-[#1f5400] tabular-nums">
                              ETB {Number(product.price).toFixed(2)}
                            </span>
                            <span className="text-[11px] text-gray-400">
                              /{product.unit || 'kg'}
                            </span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isOut
                                ? 'text-rose-700'
                                : isLow
                                ? 'text-amber-700'
                                : 'text-emerald-800'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isOut ? 'bg-rose-600' : isLow ? 'bg-amber-500' : 'bg-[#10B981]'
                              }`}
                            />
                            {isOut ? 'Out' : isLow ? `${stockNum} left` : `${stockNum} avail`}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isOut}
                          onClick={(e) => handleQuickAdd(e, product.id)}
                          className={`mt-3 w-full h-9 text-xs font-bold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            isAdded
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-white hover:bg-[#1f5400] text-gray-900 hover:text-white border-gray-300 hover:border-[#1f5400]'
                          }`}
                        >
                          {isOut ? 'Out of Stock' : isAdded ? 'Added to Cart ✓' : 'Add to Cart'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
