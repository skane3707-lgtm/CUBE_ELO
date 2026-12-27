import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { History, Home, Menu, Shield, Trophy, X } from 'lucide-react';
import { IconHistory, IconHome, IconTrophy } from '@tabler/icons-react';
import { CubeEloLogo } from '@/components/CubeEloLogo';
import { ConfigBanner } from '@/components/ConfigBanner';
import { FloatingDock } from '@/components/ui/floating-dock';

const NAV_ITEMS = [
  { to: '/', label: 'Trang chủ', icon: Home, end: true },
  { to: '/leaderboard', label: 'Bảng xếp hạng', icon: Trophy },
  { to: '/matches', label: 'Lịch sử trận đấu', icon: History },
];

const DOCK_ITEMS = [
  {
    title: 'Trang chủ',
    icon: <IconHome className="h-full w-full text-neutral-200" />,
    href: '/',
  },
  {
    title: 'Bảng xếp hạng',
    icon: <IconTrophy className="h-full w-full text-neutral-200" />,
    href: '/leaderboard',
  },
  {
    title: 'Lịch sử trận đấu',
    icon: <IconHistory className="h-full w-full text-neutral-200" />,
    href: '/matches',
  },
];

export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-[#F5F5F7]">
      <ConfigBanner />

      {/* Mobile Header (< lg) */}
      <header className="sticky top-0 z-40 border-b border-border bg-canvas/95 backdrop-blur-md lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link to="/" onClick={() => setMobileMenuOpen(false)}>
            <CubeEloLogo size={24} />
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-neutral-200 transition-colors hover:bg-surface-hover"
            aria-label="Mở menu điều hướng"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav className="border-t border-border bg-surface px-3 py-3">
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-surface-hover text-white'
                        : 'text-neutral-400 hover:bg-surface-elevated hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 flex items-center gap-3 rounded-xl border border-border px-3.5 py-2.5 text-sm font-medium text-neutral-300 hover:bg-surface-elevated hover:text-white"
              >
                <Shield className="h-4 w-4 text-neutral-400" />
                Quản trị viên
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* Desktop App Shell echoing the reference minimalist black sidebar + rounded panel */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 lg:gap-0 lg:p-4">
        {/* Left Minimal Sidebar (Desktop) */}
        <aside className="hidden w-56 shrink-0 flex-col py-3 pr-4 lg:flex">
          <Link to="/" className="px-2 py-2">
            <CubeEloLogo size={26} />
          </Link>

          <nav className="mt-6 flex flex-1 flex-col gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-surface-elevated text-white'
                      : 'text-neutral-400 hover:bg-surface hover:text-neutral-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </NavLink>
            ))}

            <div className="mt-auto space-y-2 border-t border-border/80 pt-4">
              <div className="px-3 text-[11px] leading-relaxed text-neutral-500">
                <p>Elo khởi điểm: 1000</p>
                <p>Hệ số K: 32 • BO3 tùy chỉnh</p>
              </div>
              <Link
                to="/admin"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-neutral-400 transition-colors hover:bg-surface hover:text-white"
              >
                <Shield className="h-4 w-4 shrink-0" />
                Quản trị viên
              </Link>
            </div>
          </nav>
        </aside>

        {/* Main Rounded Charcoal Content Frame */}
        <div className="flex min-w-0 flex-1 flex-col lg:rounded-3xl lg:border lg:border-border lg:bg-[#111316]">
          <main className="w-full flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            <Outlet />
          </main>

          <footer className="border-t border-border/70 px-4 py-4 pb-20 text-[11px] text-neutral-500 sm:px-6 lg:px-8 lg:pb-24">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
              <span>
                <strong className="font-semibold text-neutral-300">CUBE ELO</strong> — Thể thức đối đầu 3×3 tùy chỉnh (BO3), không phải thể thức WCA chính thức.
              </span>
              <span className="shrink-0">Chế độ công khai: Chỉ đọc</span>
            </div>
          </footer>
        </div>
      </div>

      {/* Floating Dock Navigation */}
      <FloatingDock
        items={DOCK_ITEMS}
        desktopClassName="fixed bottom-4 left-1/2 -translate-x-1/2 z-50"
        mobileClassName="fixed bottom-4 right-4 z-50"
      />
    </div>
  );
}
