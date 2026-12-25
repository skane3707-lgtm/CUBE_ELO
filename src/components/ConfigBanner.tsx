import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export function ConfigBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="border-b border-draw/30 bg-draw/10 px-4 py-3 text-sm text-amber-100">
      <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex items-center gap-2 font-semibold text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Chưa kết nối Supabase</span>
        </div>
        <p className="text-xs leading-relaxed text-amber-100/90 sm:text-sm">
          Vui lòng tạo file <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-amber-200">.env</code> từ{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-amber-200">.env.example</code> và cấu hình{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-amber-200">VITE_SUPABASE_URL</code> cùng{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-amber-200">VITE_SUPABASE_ANON_KEY</code> để tải dữ liệu thực.
        </p>
      </div>
    </div>
  );
}
