"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Sparkles } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { LanguageSwitcher } from "./language-switcher";
import { useTranslation } from "@/hooks/use-translation";

export function Navbar() {
  const { t, isRTL, isMounted } = useTranslation();
  const pathname = usePathname() || "/";
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hoveredLink, setHoveredLink] = useState<string | null>(null);

  const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  const isRouteActive = (href: string) => {
    if (href === "/") return normalizedPath === "/";
    return normalizedPath === href || normalizedPath.startsWith(href + "/");
  };
  const activeLink = hoveredLink ?? normalizedPath;

  const navLinks = [
    { href: "/", label: isMounted ? t("nav.home") : "Home", icon: "🏠" },
    { href: "/courses", label: isMounted ? t("nav.courses") : "Courses", icon: "📚" },
    { href: "/about", label: isMounted ? t("nav.about") : "About", icon: "ℹ️" },
    { href: "/admission", label: isMounted ? t("nav.admission") : "Admission", icon: "🎓" },
    { href: "/contact", label: isMounted ? t("nav.contact") : "Contact", icon: "📞" }
  ];

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isHome = normalizedPath === "/";
  const useTransparentTop = isHome && !isScrolled && !isMobileMenuOpen;

  return (
    <motion.nav
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? "py-2" : "py-3"
      }`}
    >
      {/* Clear at top on homepage, deep-emerald frosted glass after scrolling */}
      <div
        className={`absolute inset-0 transition-all duration-500 ${
          useTransparentTop
            ? "bg-transparent border-b border-transparent"
            : isScrolled
            ? "bg-[#082F1D]/90 backdrop-blur-2xl shadow-[0_14px_38px_-14px_rgba(4,24,15,0.65)] border-b border-[#C9A84C]/35"
            : "bg-[#0D4D2F]/90 backdrop-blur-xl shadow-[0_10px_28px_-14px_rgba(4,24,15,0.45)] border-b border-[#C9A84C]/25"
        }`}
      />

      {/* Top Gold Hairline Accent */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-px bg-gradient-to-r from-transparent via-[#DFC260]/65 to-transparent" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={`flex items-center justify-between gap-4 transition-all duration-300 ${
            isScrolled ? "h-14" : "h-16"
          }`}
        >
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full">
              <Image
                src="/logo.png"
                alt="Al-Itqan Institute"
                width={96}
                height={96}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                priority
              />
            </div>
            <div className="hidden md:block" suppressHydrationWarning>
              <span
                className={`block text-white font-brand font-semibold text-sm md:text-[15px] leading-tight whitespace-nowrap group-hover:text-[#F3E3AD] transition-colors duration-300 ${
                  isRTL ? "arabic-text" : ""
                }`}
                suppressHydrationWarning
              >
                {isMounted ? t("nav.brandName") : "Al-Itqan Institute"}
              </span>
              <span
                className={`text-[#F3E3AD]/85 text-[11px] flex items-center gap-1 whitespace-nowrap ${
                  isRTL ? "arabic-text" : ""
                }`}
                suppressHydrationWarning
              >
                <Sparkles className="w-2.5 h-2.5 text-[#DFC260] shrink-0" />
                {isMounted ? t("nav.brandTagline") : "Excellence in Learning"}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <div
            className="hidden md:flex items-center gap-1"
            onMouseLeave={() => setHoveredLink(null)}
          >
            {navLinks.map((link) => {
              const isCurrent = isRouteActive(link.href);
              const isHighlighted =
                hoveredLink !== null ? activeLink === link.href : isCurrent;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onMouseEnter={() => setHoveredLink(link.href)}
                  aria-current={isCurrent ? "page" : undefined}
                  className="relative px-3.5 lg:px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 group"
                >
                  <span
                    className={`relative z-10 transition-colors duration-200 ${
                      isHighlighted
                        ? "text-[#F3E3AD]"
                        : "text-white/90 group-hover:text-[#F3E3AD]"
                    }`}
                  >
                    {link.label}
                  </span>
                  <span
                    className={`absolute left-3.5 right-3.5 bottom-1 h-px bg-gradient-to-r from-transparent via-[#DFC260] to-transparent transition-opacity duration-200 ${
                      hoveredLink === link.href ? "opacity-85" : "opacity-0"
                    }`}
                  />
                  {isCurrent && (
                    <motion.div
                      layoutId="activeNav"
                      className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-[2px] rounded-full bg-gradient-to-r from-[#F3E3AD] to-[#C9A84C] shadow-[0_0_10px_rgba(201,168,76,0.85)]"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Right Controls & Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-2xl bg-[var(--menu-bg)] border border-[var(--menu-border)] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.28)]">
              <LanguageSwitcher />
              <div className="w-px h-5 bg-[var(--border)]" />
              <ThemeToggle />
            </div>

            {/* Login Button */}
            <Link
              href="/auth/login"
              className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-white/95 hover:text-[#F3E3AD] text-sm font-medium transition-colors duration-200 rounded-xl hover:bg-white/10 whitespace-nowrap shrink-0"
              suppressHydrationWarning
            >
              {t("nav.login")}
            </Link>

            {/* Primary Gold CTA Button */}
            <Link
              href="/admission"
              className="hidden md:inline-flex items-center gap-2 cinematic-sheen bg-gradient-to-r from-[#DFC260] via-[#C9A84C] to-[#B08826] text-[#0B2E1D] px-5 py-2.5 rounded-xl font-bold text-sm transition-all duration-200 border border-[#F3E3AD]/55 shadow-[0_10px_24px_-8px_rgba(201,168,76,0.65)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-8px_rgba(201,168,76,0.8)] whitespace-nowrap shrink-0"
              suppressHydrationWarning
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {t("nav.applyNow")}
            </Link>

            {/* Mobile Menu Button */}
            <motion.button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
              className="md:hidden p-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-[#C9A84C]/45 text-white transition-all duration-200"
            >
              <AnimatePresence mode="wait">
                {isMobileMenuOpen ? (
                  <motion.div
                    key="close"
                    initial={{ rotate: -90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: 90, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    <X size={21} />
                  </motion.div>
                ) : (
                  <motion.div
                    key="menu"
                    initial={{ rotate: 90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: -90, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    <Menu size={21} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Mobile Glass Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden overflow-hidden"
          >
            <div className="mx-4 mt-2 glass-emerald rounded-2xl overflow-hidden">
              <div className="p-4 space-y-1">
                {navLinks.map((link, index) => (
                  <motion.div
                    key={link.href}
                    initial={{ x: isRTL ? 16 : -16, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: index * 0.05, duration: 0.25 }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 font-medium ${
                        isRouteActive(link.href)
                          ? "bg-[#C9A84C]/20 text-[#F3E3AD] border border-[#C9A84C]/40"
                          : "text-white/95 hover:bg-white/10 hover:text-[#F3E3AD]"
                      }`}
                    >
                      <span className="text-base">{link.icon}</span>
                      <span>{link.label}</span>
                    </Link>
                  </motion.div>
                ))}

                <div className="pt-3 mt-3 border-t border-[#C9A84C]/25 space-y-2.5">
                  <div className="flex items-center justify-between px-4 py-2">
                    <span className="text-sm text-[#F3E3AD]/90">Settings</span>
                    <div className="flex items-center gap-2 bg-[var(--menu-bg)] border border-[var(--menu-border)] p-1 rounded-xl">
                      <LanguageSwitcher />
                      <ThemeToggle />
                    </div>
                  </div>

                  <Link
                    href="/auth/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block px-4 py-3 text-center text-white hover:text-[#F3E3AD] font-medium rounded-xl border border-[#C9A84C]/35 hover:bg-white/10 transition-all"
                    suppressHydrationWarning
                  >
                    {t("nav.login")}
                  </Link>

                  <Link
                    href="/admission"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block py-3 text-center bg-gradient-to-r from-[#DFC260] via-[#C9A84C] to-[#B08826] text-[#0B2E1D] rounded-xl font-bold shadow-lg"
                    suppressHydrationWarning
                  >
                    {t("nav.applyNow")}
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}
