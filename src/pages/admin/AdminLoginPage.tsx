import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import { CubeEloLogo } from '@/components/CubeEloLogo';
import { ConfigBanner } from '@/components/ConfigBanner';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase';

export function AdminLoginPage() {
  const { user, isAdmin, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user && isAdmin) {
    const target = (location.state as { from?: string } | null)?.from || '/admin';
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const { error: loginError } = await signIn(email, password);
    setSubmitting(false);

    if (loginError) {
      setError(loginError);
      return;
    }

    const target = (location.state as { from?: string } | null)?.from || '/admin';
    navigate(target, { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-white">
      <ConfigBanner />

      <div className="flex flex-1 flex-col items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="flex flex-col items-center text-center">
            <CubeEloLogo size={38} subtitle="CỔNG QUẢN TRỊ VIÊN" />
            <h1 className="mt-5 font-display text-2xl font-extrabold text-white">
              Đăng nhập quản trị viên
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Chỉ tài khoản quản trị viên (ADMIN) mới có quyền quản lý người chơi và trận đấu.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="esports-card space-y-4 p-6">
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-loss/40 bg-loss/10 p-3 text-sm text-red-200">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-loss" />
                <p>{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Email quản trị
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@cubeelo.example"
                className="input-field"
                disabled={!isSupabaseConfigured || submitting}
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Mật khẩu
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field"
                disabled={!isSupabaseConfigured || submitting}
              />
            </div>

            <button
              type="submit"
              disabled={!isSupabaseConfigured || submitting}
              className="btn-primary w-full py-3"
            >
              <Lock className="h-4 w-4" />
              {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
            </button>

            <p className="border-t border-border pt-3 text-center text-xs text-slate-500">
              Hệ thống đã tắt đăng ký công khai. Tài khoản quản trị được cấp trực tiếp qua Supabase Auth.
            </p>
          </form>

          <div className="text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-accent-cyan"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại trang công khai
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
