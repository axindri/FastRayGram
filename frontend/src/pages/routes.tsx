import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { TOO_MANY_REQUESTS_PATH } from "@/constants";

import { useAuth } from "@/auth";
import { LoadingScreen } from "@/components/LoadingScreen";
import { RequireAdmin } from "@/components/RequireAdmin";
import { AppLayout } from "@/layouts/AppLayout";
import { ForbiddenPage } from "@/pages/ForbiddenPage";
import { LoginPage } from "@/pages/LoginPage";
import { MonitoringPage } from "@/pages/MonitoringPage";
import { PaymentFailPage } from "@/pages/PaymentFailPage";
import { PaymentSuccessPage } from "@/pages/PaymentSuccessPage";
import { PaymentsAllPage } from "@/pages/payments/AllPage";
import { PaymentsPaidPage } from "@/pages/payments/PaidPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { RegisterPage } from "@/pages/RegisterPage";
import { BannerPage } from "@/pages/BannerPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { RegistrationPage } from "@/pages/RegistrationPage";
import { ChallengesPage } from "@/pages/SecurityPage";
import { SettingsNotificationsPage } from "@/pages/SettingsNotificationsPage";
import { SettingsTelegramPage } from "@/pages/SettingsTelegramPage";
import { SettingsAppearancePage } from "@/pages/SettingsAppearancePage";
import { TooManyRequestsPage } from "@/pages/TooManyRequestsPage";
import { UsersAllPage } from "@/pages/users/AllPage";
import { UsersCreatePage } from "@/pages/users/CreatePage";
import { UsersXuiPage } from "@/pages/users/XuiPage";

function ProtectedLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <AppLayout />;
}

export function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <Routes>
      <Route path={TOO_MANY_REQUESTS_PATH} element={<TooManyRequestsPage />} />
      <Route path="/login" element={user ? <Navigate to="/profile" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/profile" replace /> : <RegisterPage />} />

      <Route element={<ProtectedLayout />}>
        <Route path="/profile" element={<ProfilePage />} />

        <Route path="/settings">
          <Route index element={<Navigate to="/settings/appearance" replace />} />
          <Route path="appearance" element={<SettingsAppearancePage />} />
          <Route path="telegram" element={<SettingsTelegramPage />} />
          <Route path="notifications" element={<SettingsNotificationsPage />} />
        </Route>
        <Route path="/appearance" element={<Navigate to="/settings/appearance" replace />} />

        <Route path="/payment/success" element={<PaymentSuccessPage />} />
        <Route path="/payment/fail" element={<PaymentFailPage />} />
        <Route path="/forbidden" element={<ForbiddenPage />} />
        <Route path="/" element={<Navigate to="/profile" replace />} />

        <Route element={<RequireAdmin />}>
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/monitoring" element={<MonitoringPage />} />

          <Route path="/payments">
            <Route index element={<Navigate to="/payments/all" replace />} />
            <Route path="all" element={<PaymentsAllPage />} />
            <Route path="paid" element={<PaymentsPaidPage />} />
          </Route>

          <Route path="/security">
            <Route index element={<Navigate to="/security/challenges" replace />} />
            <Route path="challenges" element={<ChallengesPage />} />
            <Route path="*" element={<Navigate to="/security/challenges" replace />} />
          </Route>

          <Route path="/users">
            <Route index element={<Navigate to="/users/create" replace />} />
            <Route path="create" element={<UsersCreatePage />} />
            <Route path="all" element={<UsersAllPage />} />
            <Route path="xui" element={<UsersXuiPage />} />
          </Route>

          <Route path="/registration" element={<RegistrationPage />} />

          <Route path="/notifications">
            <Route index element={<Navigate to="/notifications/personal" replace />} />
            <Route path="personal" element={<NotificationsPage />} />
            <Route path="banner" element={<BannerPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
