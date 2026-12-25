import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/components/AdminLayout';
import { AdminRoute } from '@/components/AdminRoute';
import { PublicLayout } from '@/components/PublicLayout';
import { AuthProvider } from '@/context/AuthContext';
import { HomePage } from '@/pages/HomePage';
import { LeaderboardPage } from '@/pages/LeaderboardPage';
import { MatchDetailPage } from '@/pages/MatchDetailPage';
import { MatchHistoryPage } from '@/pages/MatchHistoryPage';
import { PlayerProfilePage } from '@/pages/PlayerProfilePage';
import { AdminCreateMatchPage } from '@/pages/admin/AdminCreateMatchPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminEditMatchPage } from '@/pages/admin/AdminEditMatchPage';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminMatchesPage } from '@/pages/admin/AdminMatchesPage';
import { AdminPlayersPage } from '@/pages/admin/AdminPlayersPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Read-Only Website */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/players/:id" element={<PlayerProfilePage />} />
            <Route path="/matches" element={<MatchHistoryPage />} />
            <Route path="/matches/:id" element={<MatchDetailPage />} />
          </Route>

          {/* Admin Auth */}
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Protected Admin Area */}
          <Route element={<AdminRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/players" element={<AdminPlayersPage />} />
              <Route path="/admin/matches" element={<AdminMatchesPage />} />
              <Route path="/admin/matches/new" element={<AdminCreateMatchPage />} />
              <Route path="/admin/matches/:id/edit" element={<AdminEditMatchPage />} />
            </Route>
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
