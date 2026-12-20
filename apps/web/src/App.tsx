import { Navigate, Route, Routes } from 'react-router';
import { Loading } from './components/ui.tsx';
import { useAuth } from './lib/auth.tsx';
import { useProfilesRealtime } from './lib/profiles.ts';
import { LoginPage } from './pages/LoginPage.tsx';
import { ProfileFormPage } from './pages/ProfileFormPage.tsx';
import { ProfilesPage } from './pages/ProfilesPage.tsx';
import { SetPasswordPage } from './pages/SetPasswordPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { SpeakPage } from './pages/SpeakPage.tsx';

export function App() {
  const { session, loading, mustSetPassword } = useAuth();
  useProfilesRealtime(session?.user.id);

  if (loading) return <Loading />;
  if (!session) return <LoginPage />;
  if (mustSetPassword) return <SetPasswordPage />;

  return (
    <Routes>
      <Route path="/" element={<ProfilesPage />} />
      <Route path="/new" element={<ProfileFormPage />} />
      <Route path="/p/:profileId" element={<SpeakPage />} />
      <Route path="/p/:profileId/edit" element={<ProfileFormPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
