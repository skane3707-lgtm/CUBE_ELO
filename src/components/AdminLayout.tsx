import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { CubeEloLogo } from '@/components/CubeEloLogo';
import { ConfigBanner } from '@/components/ConfigBanner';
import { useAuth } from '@/context/AuthContext';

const ADMIN_NAV = [
  { to: '/admin', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/admin/matches/new', label: 'Tạo trận đấu', icon: PlusCircle },
  { to: '/admin/matches', label: 'Quản lý trận đấu', icon: Swords, end: true },
  { to: '/admin/players', label: 'Người chơi', icon: Users },
];

export function AdminLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-[#F5F5F7]">
      <ConfigBanner />

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 lg:p-4">
        {/* Desktop Sidebar */}
        <aside className="hidden w-56 shrink-0 flex-col py-3 pr-4 lg:flex">
          <Link to="/admin" className="px-2 py-2">
            <CubeEloLogo size={24} subtitle="QUẢN TRỊ HỆ THỐNG" />
          </Link>

          <nav className="mt-6 flex flex-1 flex-col gap-1">
            {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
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
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}

            <div className="mt-auto space-y-2 border-t border-border/80 pt-4">
              <Link
                to="/"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-400 transition-colors hover:bg-surface hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về trang công khai
              </Link>
              <div className="rounded-xl border border-border bg-surface px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wider text-neutral-500">
                  Quản trị viên
                </p>
                <p className="mt-0.5 truncate text-xs text-neutral-300">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-loss/30 bg-loss/10 px-3 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-loss/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </div>
          </nav>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col lg:rounded-3xl lg:border lg:border-border lg:bg-[#111316]">
          {/* Mobile Top Bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-canvas/95 px-4 backdrop-blur-md lg:hidden">
            <CubeEloLogo size={22} subtitle="QUẢN TRỊ HỆ THỐNG" />
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-neutral-200"
              aria-label="Mở menu quản trị"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </header>

          {sidebarOpen && (
            <div className="border-b border-border bg-surface px-3 py-3 lg:hidden">
              <div className="flex flex-col gap-1">
                {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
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
                  to="/"
                  onClick={() => setSidebarOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm text-neutral-400"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Về trang công khai
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex items-center justify-center gap-2 rounded-full border border-loss/30 bg-loss/10 px-3.5 py-2.5 text-sm font-semibold text-red-300"
                >
                  <LogOut className="h-4 w-4" />
                  Đăng xuất
                </button>
              </div>
            </div>
          )}

          <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
