'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { api } from '@/lib/api';
import type { Product } from '@/types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/contexts/CartContext';

type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'discount_desc' | 'name_asc';
type SearchScope = 'all' | 'name' | 'farmer' | 'location';

const isRecentHarvest = (harvestDate?: string) => {
  if (!harvestDate) return false;
  const diffDays = (Date.now() - new Date(harvestDate).getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= -1 && diffDays <= 7;
};

export default function BuyerDashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showSidebarFilters, setShowSidebarFilters] = useState(true);
  const [showAdvancedPanel, setShowAdvancedPanel] = useState(false);
  const [openSections, setOpenSections] = useState<Record<'category' | 'price' | 'deals' | 'fulfillment', boolean>>({
    category: true,
    price: true,
    deals: true,
    fulfillment: true,
  });
  const toggleSection = (key: 'category' | 'price' | 'deals' | 'fulfillment') =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const [loading, setLoading] = useState(true);
  const [addedId, setAddedId] = useState<number | null>(null);
  const router = useRouter();
  const { cart, toggleCart, addToCart } = useCart();

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('all');
  const [minPriceInput, setMinPriceInput] = useState('');
  const [priceLimit, setPriceLimit] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [organicOnly, setOrganicOnly] = useState(false);
  const [discountedOnly, setDiscountedOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [pickupOnly, setPickupOnly] = useState(false);
  const [farmerDeliveryOnly, setFarmerDeliveryOnly] = useState(false);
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
      setProducts(productsRes.products || []);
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

  const getEffectivePrice = (p: any) => {
    const hasDisc =
      p.discount_price &&
      Number(p.discount_price) > 0 &&
      Number(p.discount_price) < Number(p.price);
    return hasDisc ? Number(p.discount_price) : Number(p.price || 0);
  };

  const getDiscountPct = (p: any) => {
    if (
      !p.discount_price ||
      Number(p.discount_price) <= 0 ||
      Number(p.discount_price) >= Number(p.price)
    ) {
      return 0;
    }
    return Math.round((1 - Number(p.discount_price) / Number(p.price)) * 100);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minP = minPriceInput !== '' ? Number(minPriceInput) : 0;

    const list = products.filter((p: any) => {
      if (q) {
        const nameMatch = (p.name?.toLowerCase() || '').includes(q);
        const catMatch = (p.category_name?.toLowerCase() || '').includes(q);
        const farmerMatch = (p.farmer_name?.toLowerCase() || '').includes(q);
        const locMatch = (p.farm_location?.toLowerCase() || '').includes(q);
        const descMatch = (p.description?.toLowerCase() || '').includes(q);

        if (searchScope === 'name' && !nameMatch && !catMatch) return false;
        if (searchScope === 'farmer' && !farmerMatch) return false;
        if (searchScope === 'location' && !locMatch) return false;
        if (searchScope === 'all' && !nameMatch && !catMatch && !farmerMatch && !locMatch && !descMatch) {
          return false;
        }
      }

      const effPrice = getEffectivePrice(p);
      if (effPrice > effectivePriceLimit) return false;
      if (!isNaN(minP) && minP > 0 && effPrice < minP) return false;

      if (selectedCategory) {
        const matchesCat =
          p.category_id?.toString() === selectedCategory ||
          p.category?.name === selectedCategory ||
          p.category_name === selectedCategory;
        if (!matchesCat) return false;
      }

      if (organicOnly && !p.is_organic) return false;
      if (discountedOnly && getDiscountPct(p) === 0) return false;
      if (inStockOnly && Number(p.stock || 0) <= 0) return false;
      if (pickupOnly && p.pickup_available === false) return false;
      if (farmerDeliveryOnly && !p.farmer_delivery_available) return false;

      return true;
    });

    return [...list].sort((a: any, b: any) => {
      switch (sortBy) {
        case 'price_asc':
          return getEffectivePrice(a) - getEffectivePrice(b);
        case 'price_desc':
          return getEffectivePrice(b) - getEffectivePrice(a);
        case 'discount_desc':
          return getDiscountPct(b) - getDiscountPct(a);
        case 'name_asc':
          return String(a.name || '').localeCompare(String(b.name || ''));
        case 'newest':
        default:
          return Number(b.id || 0) - Number(a.id || 0);
      }
    });
  }, [
    products,
    searchQuery,
    searchScope,
    minPriceInput,
    effectivePriceLimit,
    selectedCategory,
    organicOnly,
    discountedOnly,
    inStockOnly,
    pickupOnly,
    farmerDeliveryOnly,
    sortBy,
  ]);

  const unreadCount = notifications.filter((n) => n.status === 'unread' || !n.is_read).length;

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    searchScope !== 'all' ||
    minPriceInput !== '' ||
    selectedCategory !== null ||
    effectivePriceLimit < maxPrice ||
    organicOnly ||
    discountedOnly ||
    inStockOnly ||
    pickupOnly ||
    farmerDeliveryOnly ||
    sortBy !== 'newest';

  const resetFilters = () => {
    setSearchQuery('');
    setSearchScope('all');
    setMinPriceInput('');
    setSelectedCategory(null);
    setPriceLimit(null);
    setOrganicOnly(false);
    setDiscountedOnly(false);
    setInStockOnly(false);
    setPickupOnly(false);
    setFarmerDeliveryOnly(false);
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

  const discountedCount = useMemo(
    () => products.filter((p) => getDiscountPct(p) > 0).length,
    [products]
  );

  const filterSidebarContent = (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden divide-y divide-gray-200">
      {/* Filter Header */}
      <div className="px-4 py-3.5 flex items-center justify-between bg-gray-50/70">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-[#1f5400]">tune</span>
          <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">Filters</h4>
        </div>
        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#1f5400] hover:underline cursor-pointer"
            >
              Reset All
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSidebarFilters(false)}
            className="hidden lg:inline-flex p-1 text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
            title="Collapse Filters"
            aria-label="Collapse Filters"
          >
            <span className="material-symbols-outlined text-[18px]">chevron_left</span>
          </button>
        </div>
      </div>

      {/* Category Filter */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => toggleSection('category')}
            className="flex items-center gap-1.5 font-bold text-gray-800 text-xs uppercase tracking-wider cursor-pointer"
          >
            <span>Category</span>
            <span className="material-symbols-outlined text-[16px] text-gray-400">
              {openSections.category ? 'expand_less' : 'expand_more'}
            </span>
          </button>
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
        {openSections.category && (
        <div className="mt-3 space-y-2 max-h-56 overflow-y-auto pr-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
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
        )}
      </div>

      {/* Price Range Filter */}
      <div className="p-4">
        <button
          type="button"
          onClick={() => toggleSection('price')}
          className="w-full flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center gap-1.5 font-bold text-gray-800 text-xs uppercase tracking-wider">
            <span>Price Range</span>
            <span className="material-symbols-outlined text-[16px] text-gray-400">
              {openSections.price ? 'expand_less' : 'expand_more'}
            </span>
          </span>
          <span className="text-xs font-bold text-[#1f5400] tabular-nums">
            ≤ ETB {effectivePriceLimit.toLocaleString()}
          </span>
        </button>

        {openSections.price && (
        <div className="mt-3">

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
            <label className="text-[10px] text-gray-400 uppercase block">Min (ETB)</label>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              className="w-full bg-transparent text-xs font-bold text-gray-800 focus:outline-none tabular-nums"
            />
          </div>
          <div className="bg-gray-50 border border-gray-200 px-2.5 py-1.5">
            <span className="text-[10px] text-gray-400 uppercase block">Max (ETB)</span>
            <p className="text-xs font-bold text-[#1f5400] tabular-nums">
              {effectivePriceLimit.toLocaleString()}
            </p>
          </div>
        </div>
        </div>
        )}
      </div>

      {/* Deals & Quality */}
      <div className="p-4">
        <button
          type="button"
          onClick={() => toggleSection('deals')}
          className="w-full flex items-center justify-between font-bold text-gray-800 text-xs uppercase tracking-wider cursor-pointer"
        >
          <span>Deals &amp; Quality</span>
          <span className="material-symbols-outlined text-[16px] text-gray-400">
            {openSections.deals ? 'expand_less' : 'expand_more'}
          </span>
        </button>
        {openSections.deals && (
        <div className="mt-3 space-y-2.5">
        <label className="flex items-center justify-between cursor-pointer py-0.5">
          <span className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={discountedOnly}
              onChange={(e) => setDiscountedOnly(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#1f5400]"
            />
            <span className="text-xs font-medium text-gray-700">On Sale / Discounted</span>
          </span>
          {discountedCount > 0 && (
            <span className="text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.5 tabular-nums">
              {discountedCount}
            </span>
          )}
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
        <label className="flex items-center gap-2.5 cursor-pointer py-0.5">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#1f5400]"
          />
          <span className="text-xs font-medium text-gray-700">In Stock Only</span>
        </label>
        </div>
        )}
      </div>

      {/* Delivery Capabilities */}
      <div className="p-4">
        <button
          type="button"
          onClick={() => toggleSection('fulfillment')}
          className="w-full flex items-center justify-between font-bold text-gray-800 text-xs uppercase tracking-wider cursor-pointer"
        >
          <span>Fulfillment</span>
          <span className="material-symbols-outlined text-[16px] text-gray-400">
            {openSections.fulfillment ? 'expand_less' : 'expand_more'}
          </span>
        </button>
        {openSections.fulfillment && (
        <div className="mt-3 space-y-2.5">
        <label className="flex items-center gap-2.5 cursor-pointer py-0.5">
          <input
            type="checkbox"
            checked={pickupOnly}
            onChange={(e) => setPickupOnly(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#1f5400]"
          />
          <span className="text-xs font-medium text-gray-700">Farm Gate Pickup</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer py-0.5">
          <input
            type="checkbox"
            checked={farmerDeliveryOnly}
            onChange={(e) => setFarmerDeliveryOnly(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#1f5400]"
          />
          <span className="text-xs font-medium text-gray-700">Farmer Direct Delivery</span>
        </label>
        </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col text-gray-900">
      {/* ════════════════ CLEAN TOP HEADER BAR (NO SEARCH INPUT) ════════════════ */}
      <header className="bg-white border-b border-gray-300 sticky top-0 z-40">
        <div className="h-16 pl-3 pr-4 md:pl-4 md:pr-8 flex items-center justify-between gap-4 w-full">
          {/* Logo */}
          <Link
            href="/"
            className="text-xl font-bold text-[#1f5400] flex items-center gap-2 tracking-tight shrink-0"
          >
            <span className="material-symbols-outlined text-[26px]">eco</span>
            <span className="tracking-wider uppercase text-sm font-extrabold">GreenHarvest</span>
          </Link>

          {/* Right Account & Cart Controls */}
          <div className="flex items-center gap-3 md:gap-5 shrink-0">
            {/* Cart Button */}
            <button
              type="button"
              onClick={toggleCart}
              className="relative p-1.5 text-gray-700 hover:text-[#1f5400] flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">
                shopping_cart
              </span>
              {cart.length > 0 && (
                <span className="absolute -top-0.5 -right-1 w-4 h-4 bg-[#1f5400] text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                  {cart.length}
                </span>
              )}
            </button>

            {/* Notifications */}
            <div className="relative hidden sm:block" ref={notifRef}>
              <button
                type="button"
                onClick={() => setIsNotifOpen((v) => !v)}
                className="relative p-1.5 text-gray-700 hover:text-[#1f5400] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <span className="material-symbols-outlined text-[22px]">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-rose-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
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
                className="flex items-center gap-2 py-1 text-gray-800 hover:text-[#1f5400] transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-[#1f5400] text-white flex items-center justify-center font-bold text-xs uppercase">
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
      </header>

      {/* ════════════════ MAIN MARKETPLACE WORKBENCH ════════════════ */}
      <main className="flex-1 w-full pl-3 pr-4 md:pl-4 md:pr-8 py-6 flex flex-col gap-5">
        {/* ADVANCED SEARCH BAR WORKBENCH */}
        <div className="border-b border-gray-200 pb-4 space-y-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
            {/* Search Scope Selector */}
            <select
              value={searchScope}
              onChange={(e) => setSearchScope(e.target.value as SearchScope)}
              aria-label="Search scope"
              className="h-11 bg-gray-50 border border-gray-200 rounded-md px-3 text-xs font-bold text-gray-800 focus:outline-none focus:border-[#1f5400] shrink-0"
            >
              <option value="all">Search: All Fields</option>
              <option value="name">Produce &amp; Category</option>
              <option value="farmer">Farm / Seller</option>
              <option value="location">Region / Origin</option>
            </select>

            {/* Main Search Input */}
            <div className="flex-1 relative flex items-center bg-gray-50 border border-gray-200 rounded-md focus-within:bg-white focus-within:border-[#1f5400] h-11 px-3.5 gap-2.5 transition-colors">
              <span className="material-symbols-outlined text-gray-400 text-[20px] shrink-0">
                search
              </span>
              <input
                type="text"
                placeholder={
                  searchScope === 'farmer'
                    ? 'Search by farm or producer name...'
                    : searchScope === 'location'
                    ? 'Search by Ethiopian region, city, or woreda (e.g., Debre Birhan, Oromia)...'
                    : 'Search fresh produce, crops, farms, or origin...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-full bg-transparent text-sm font-medium text-gray-900 placeholder-gray-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-gray-400 hover:text-gray-700 cursor-pointer shrink-0"
                  aria-label="Clear search"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              )}
            </div>

            {/* Advanced Options Toggle */}
            <button
              type="button"
              onClick={() => setShowAdvancedPanel((v) => !v)}
              aria-expanded={showAdvancedPanel}
              className={`h-11 px-4 rounded-md border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 ${
                showAdvancedPanel
                  ? 'bg-[#1f5400] text-white border-[#1f5400]'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-800 border-gray-200'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">manage_search</span>
              <span>Advanced</span>
              <span className="material-symbols-outlined text-[16px]">
                {showAdvancedPanel ? 'expand_less' : 'expand_more'}
              </span>
            </button>
          </div>

          {/* Quick Catchy Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mr-1">
              Quick Filter:
            </span>
            <button
              type="button"
              onClick={() => setDiscountedOnly((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                discountedOnly
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">local_offer</span>
              <span>Deals &amp; Discounts {discountedCount > 0 ? `(${discountedCount})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={() => setOrganicOnly((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                organicOnly
                  ? 'bg-[#1f5400] text-white border-[#1f5400]'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">eco</span>
              <span>Certified Organic</span>
            </button>
            <button
              type="button"
              onClick={() => setPickupOnly((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                pickupOnly
                  ? 'bg-[#1f5400] text-white border-[#1f5400]'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border-gray-200'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">storefront</span>
              <span>Farm Pickup</span>
            </button>
            <button
              type="button"
              onClick={() => setFarmerDeliveryOnly((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                farmerDeliveryOnly
                  ? 'bg-[#1f5400] text-white border-[#1f5400]'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border-gray-200'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">local_shipping</span>
              <span>Farmer Direct</span>
            </button>
            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                inStockOnly
                  ? 'bg-[#1f5400] text-white border-[#1f5400]'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border-gray-200'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">check_circle</span>
              <span>In Stock</span>
            </button>
          </div>

          {/* Expandable Advanced Panel */}
          {showAdvancedPanel && (
            <div className="pt-3 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Category
                </label>
                <select
                  value={selectedCategory || ''}
                  onChange={(e) => setSelectedCategory(e.target.value || null)}
                  className="w-full h-9 bg-white border border-gray-300 px-2.5 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#1f5400]"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => {
                    const val =
                      c.id?.toString() || c.category_id?.toString() || c.category_name || c.name;
                    return (
                      <option key={val} value={val}>
                        {c.category_name || c.name}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Min Price (ETB)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value)}
                  className="w-full h-9 bg-white border border-gray-300 px-2.5 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#1f5400]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Max Price (ETB)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder={String(maxPrice)}
                  value={priceLimit !== null ? String(priceLimit) : ''}
                  onChange={(e) =>
                    setPriceLimit(e.target.value !== '' ? Number(e.target.value) : null)
                  }
                  className="w-full h-9 bg-white border border-gray-300 px-2.5 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#1f5400]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Sort Order
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full h-9 bg-white border border-gray-300 px-2.5 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#1f5400]"
                >
                  <option value="newest">Newest Harvest</option>
                  <option value="discount_desc">Biggest Discount</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="name_asc">Name: A to Z</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Title + Result Count + Sort & View Switcher */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-gray-200 pb-3">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1 font-medium">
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
              <h1 className="text-base md:text-lg font-bold text-gray-900 uppercase tracking-wider">
                Fresh Produce Marketplace
              </h1>
              <span className="text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-300 px-2 py-0.5 tabular-nums">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'listing' : 'listings'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {!showSidebarFilters && (
              <button
                type="button"
                onClick={() => setShowSidebarFilters(true)}
                className="hidden lg:inline-flex h-9 px-3 rounded-md border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-800 items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-[#1f5400]">tune</span>
                <span>Show Filters</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              className="lg:hidden h-9 px-3 rounded-md border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-800 flex items-center gap-1.5 cursor-pointer"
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
                className="h-9 rounded-md border border-gray-200 bg-gray-50 px-2.5 text-xs font-semibold text-gray-800 focus:outline-none focus:border-[#1f5400]"
              >
                <option value="newest">Newest Harvest</option>
                <option value="discount_desc">Biggest Discount</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>

            <div className="flex rounded-md border border-gray-200 bg-gray-50 overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`h-9 w-9 flex items-center justify-center transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#1f5400] text-white'
                    : 'text-gray-500 hover:bg-gray-100'
                }`}
                aria-label="Grid view"
              >
                <span className="material-symbols-outlined text-[18px]">grid_view</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`h-9 w-9 flex items-center justify-center border-l border-gray-200 transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#1f5400] text-white'
                    : 'text-gray-500 hover:bg-gray-100'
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
                {searchScope !== 'all' ? `${searchScope}: ` : ''}&ldquo;{searchQuery.trim()}&rdquo;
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
                {selectedCategoryLabel}
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  ×
                </button>
              </span>
            )}
            {discountedOnly && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                On Sale
                <button
                  type="button"
                  onClick={() => setDiscountedOnly(false)}
                  className="text-rose-500 hover:text-rose-900 cursor-pointer"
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
              Reset all
            </button>
          </div>
        )}

        {/* Mobile Filters Collapsible */}
        {showMobileFilters && <div className="lg:hidden">{filterSidebarContent}</div>}

        <div className="flex gap-6 items-start">
          {/* Left Filters Sidebar */}
          {showSidebarFilters && (
            <aside className="w-64 shrink-0 hidden lg:block sticky top-20">
              {filterSidebarContent}
            </aside>
          )}

          {/* Product Grid / List Area */}
          <section className="flex-1 min-w-0" id="products-section">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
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
                  Try adjusting your search query, category, or filters.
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
                  const discountPct = getDiscountPct(product);
                  const effPrice = getEffectivePrice(product);
                  const freshHarvest = isRecentHarvest(product.harvest_date);

                  return (
                    <div
                      key={product.id}
                      onClick={() => router.push(`/buyer/product/${product.id}`)}
                      className="group flex flex-wrap sm:flex-nowrap items-center gap-4 p-4 hover:bg-gray-50/80 transition-colors cursor-pointer"
                    >
                      <div className="w-24 h-24 border border-gray-200 bg-gray-50 shrink-0 overflow-hidden relative">
                        {discountPct > 0 && (
                          <span className="absolute top-1 left-1 z-10 bg-rose-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 uppercase tracking-wider">
                            -{discountPct}%
                          </span>
                        )}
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
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            {product.category_name || 'Produce'}
                          </span>
                          {product.is_organic && (
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5">
                              Organic
                            </span>
                          )}
                          {freshHarvest && (
                            <span className="text-[10px] font-bold text-[#1f5400] bg-emerald-50 border border-emerald-200 px-1.5 py-0.5">
                              Fresh Harvest
                            </span>
                          )}
                          {product.pickup_available !== false && (
                            <span className="text-[10px] font-medium text-gray-600 bg-gray-50 border border-gray-200 px-1.5 py-0.5">
                              Pickup
                            </span>
                          )}
                          {product.farmer_delivery_available && (
                            <span className="text-[10px] font-medium text-gray-600 bg-gray-50 border border-gray-200 px-1.5 py-0.5">
                              Farmer Direct
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-gray-900 group-hover:text-[#1f5400] transition-colors truncate">
                          {product.name}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                          {product.farmer_name || 'Partner Farm'}
                          {product.farm_location ? ` · ${product.farm_location}` : ''}
                          {product.min_order_quantity > 1
                            ? ` · Min ${product.min_order_quantity} ${product.unit || 'kg'}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 ml-auto">
                        <div className="text-right">
                          <div className="flex items-baseline justify-end gap-1.5">
                            <p className="text-sm font-bold text-[#1f5400] tabular-nums">
                              ETB {effPrice.toFixed(2)}
                              <span className="text-[11px] font-medium text-gray-400">
                                /{product.unit || 'kg'}
                              </span>
                            </p>
                            {discountPct > 0 && (
                              <span className="text-[11px] text-gray-400 line-through tabular-nums">
                                ETB {Number(product.price).toFixed(2)}
                              </span>
                            )}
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
                            {isOut
                              ? 'Out of stock'
                              : isLow
                              ? `${stockNum} ${product.unit || 'kg'} left`
                              : `${stockNum} ${product.unit || 'kg'} in stock`}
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
                  const discountPct = getDiscountPct(product);
                  const effPrice = getEffectivePrice(product);
                  const savings = Number(product.price || 0) - effPrice;
                  const freshHarvest = isRecentHarvest(product.harvest_date);

                  return (
                    <div
                      key={product.id}
                      onClick={() => router.push(`/buyer/product/${product.id}`)}
                      className="group bg-white border border-gray-200 rounded-lg overflow-hidden hover:border-[#1f5400] hover:shadow-sm flex flex-col transition-all cursor-pointer"
                    >
                      {/* Image Container with Catchy Badges */}
                      <div className="w-full aspect-[4/3] bg-gray-50 overflow-hidden relative border-b border-gray-200">
                        <div className="absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1">
                          {discountPct > 0 && (
                            <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 uppercase tracking-wider shadow-xs">
                              Save {discountPct}%
                            </span>
                          )}
                          {product.is_organic && (
                            <span className="bg-[#1f5400] text-white text-[10px] font-bold px-2 py-0.5 uppercase tracking-wider">
                              Organic
                            </span>
                          )}
                          {freshHarvest && (
                            <span className="bg-white/95 text-[#1f5400] border border-[#1f5400]/30 text-[10px] font-bold px-1.5 py-0.5 uppercase tracking-wider">
                              Fresh Harvest
                            </span>
                          )}
                        </div>
                        {product.grade && (
                          <span className="absolute top-2.5 right-2.5 z-10 bg-white/95 text-gray-800 border border-gray-300 text-[10px] font-bold px-1.5 py-0.5">
                            {product.grade}
                          </span>
                        )}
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
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider truncate">
                            {product.category_name || 'Fresh Produce'}
                          </p>
                          {product.shelf_life_days && (
                            <span className="text-[10px] text-gray-500 font-medium shrink-0">
                              {product.shelf_life_days}d shelf
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm font-bold text-gray-900 leading-snug line-clamp-1 group-hover:text-[#1f5400] transition-colors">
                          {product.name}
                        </h3>

                        {/* Seller + Origin */}
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-gray-500 truncate">
                          <span className="material-symbols-outlined text-[13px] text-gray-400 shrink-0">
                            storefront
                          </span>
                          <span className="truncate font-medium text-gray-700">
                            {product.farmer_name || 'Partner Farm'}
                          </span>
                          {product.farm_location && (
                            <>
                              <span>·</span>
                              <span className="truncate">{product.farm_location}</span>
                            </>
                          )}
                        </div>

                        {/* Fulfillment & MOQ Chips */}
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {product.pickup_available !== false && (
                            <span className="text-[10px] font-semibold text-gray-600 bg-gray-50 border border-gray-200 rounded px-1.5 py-0.5">
                              Pickup
                            </span>
                          )}
                          {product.farmer_delivery_available && (
                            <span className="text-[10px] font-semibold text-gray-600 bg-gray-50 border border-gray-200 rounded px-1.5 py-0.5">
                              Farmer Direct
                            </span>
                          )}
                          {Number(product.min_order_quantity || 1) > 1 && (
                            <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                              Min {product.min_order_quantity} {product.unit || 'kg'}
                            </span>
                          )}
                        </div>

                        {/* Price + Savings + Stock */}
                        <div className="mt-auto pt-3 border-t border-gray-100 flex items-end justify-between gap-2">
                          <div>
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="text-base font-extrabold text-[#1f5400] tabular-nums">
                                ETB {effPrice.toFixed(2)}
                              </span>
                              <span className="text-[11px] text-gray-400">
                                /{product.unit || 'kg'}
                              </span>
                            </div>
                            {discountPct > 0 && (
                              <div className="flex items-center gap-1.5 text-[10px]">
                                <span className="text-gray-400 line-through tabular-nums">
                                  ETB {Number(product.price).toFixed(2)}
                                </span>
                                <span className="font-bold text-rose-700">
                                  (Save ETB {savings.toFixed(0)})
                                </span>
                              </div>
                            )}
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${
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
                          className={`mt-3 w-full h-9 rounded-md border text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            isAdded
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-gray-50 hover:bg-[#1f5400] text-gray-900 hover:text-white border-gray-200 hover:border-[#1f5400]'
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
