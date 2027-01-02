'use client';

import { ReactNode, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DashboardSidebar } from '@/components/dashboard/sidebar';
import { Menu, Bell, User, Search } from 'lucide-react';
import Link from 'next/link';

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] relative">
      <div className="fixed inset-0 pointer-events-none opacity-60 islamic-mesh-light -z-10" aria-hidden="true" />
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#051B11]/55 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'tween', duration: 0.3 }}
            className="fixed left-0 top-0 h-full z-50 lg:hidden"
          >
            <DashboardSidebar userType="admin" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block fixed left-0 top-0 h-full z-30">
        <DashboardSidebar userType="admin" />
      </div>

      {/* Main Content */}
      <div className="lg:ml-64 min-h-screen flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#0A2017]/90 backdrop-blur-xl border-b border-[var(--border)] shadow-[0_1px_12px_rgba(7,49,30,0.05)]">
          <div className="px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              {/* Left: Mobile Menu */}
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 -ml-2 rounded-xl hover:bg-[#0D4D2F]/10 dark:hover:bg-white/10 transition-colors"
                >
                  <Menu className="w-6 h-6 text-[#28523D] dark:text-[#C8D9CF]" />
                </button>

                {/* Search */}
                <div className="hidden sm:block">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#527060] dark:text-[#8FA89A]" />
                    <input
                      type="text"
                      placeholder="Search anything..."
                      className="pl-10 pr-4 py-2 w-64 lg:w-80 bg-[#F4F9F6]/90 dark:bg-[#0F2E20]/85 border border-[#0D4D2F]/15 dark:border-[#C9A84C]/20 rounded-xl text-sm text-[#0D3521] dark:text-[#F4F9F6] placeholder:text-[#527060]/75 dark:placeholder:text-[#8FA89A]/75 focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/25 focus:border-[#C9A84C] transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Right: Actions */}
              <div className="flex items-center gap-2 sm:gap-4">
                {/* Mobile Search */}
                <button
                  onClick={() => setSearchOpen(!searchOpen)}
                  aria-label="Toggle search"
                  className="sm:hidden p-2 rounded-xl hover:bg-[#0D4D2F]/10 dark:hover:bg-white/10 transition-colors"
                >
                  <Search className="w-5 h-5 text-[#28523D] dark:text-[#C8D9CF]" />
                </button>

                {/* Notifications */}
                <button
                  aria-label="Notifications"
                  className="relative p-2 rounded-xl hover:bg-[#0D4D2F]/10 dark:hover:bg-white/10 transition-colors"
                >
                  <Bell className="w-5 h-5 text-[#28523D] dark:text-[#C8D9CF]" />
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#C9A84C] ring-2 ring-white dark:ring-[#0A2017] rounded-full" />
                </button>

                {/* Profile */}
                <Link
                  href="/dashboard/admin/settings"
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl border border-transparent hover:border-[#C9A84C]/30 hover:bg-[#F4F9F6]/90 dark:hover:bg-[#123526]/70 transition-colors"
                >
                  <div className="w-8 h-8 bg-[#0D4D2F]/10 dark:bg-[#C9A84C]/20 border border-[#C9A84C]/45 rounded-full flex items-center justify-center">
                    <User className="w-4 h-4 text-[#0D4D2F] dark:text-[#F3E3AD]" />
                  </div>
                  <span className="hidden sm:block text-sm font-medium text-[#0D3521] dark:text-[#F4F9F6]">
                    Admin
                  </span>
                </Link>
              </div>
            </div>

            {/* Mobile Search Bar */}
            <AnimatePresence>
              {searchOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="sm:hidden overflow-hidden mt-4"
                >
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#527060] dark:text-[#8FA89A]" />
                    <input
                      type="text"
                      placeholder="Search anything..."
                      className="w-full pl-10 pr-4 py-2 bg-[#F4F9F6]/90 dark:bg-[#0F2E20]/85 border border-[#0D4D2F]/15 dark:border-[#C9A84C]/20 rounded-xl text-sm text-[#0D3521] dark:text-[#F4F9F6] placeholder:text-[#527060]/75 dark:placeholder:text-[#8FA89A]/75 focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/25 focus:border-[#C9A84C] transition-colors"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
