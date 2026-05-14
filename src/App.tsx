import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';

// Lazy load components
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const BinChecker = lazy(() => import('./pages/BinChecker'));
const Wallet = lazy(() => import('./pages/Wallet'));
const Profile = lazy(() => import('./pages/Profile'));
const TopUp = lazy(() => import('./pages/TopUp'));
const Layout = lazy(() => import('./components/Layout'));
const Admin = lazy(() => import('./pages/Admin'));
const Module = lazy(() => import('./pages/Module'));
const Settings = lazy(() => import('./pages/Settings'));

// Route guard for protected routes
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, profile, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-dark text-hacking-green font-mono">
        <div className="w-12 h-12 border-4 border-hacking-green/20 border-t-hacking-green rounded-full animate-spin mb-4" />
        <p className="animate-pulse">ESTABLISHING_SECURE_CONNECTION...</p>
      </div>
    );
  }
  
  if (!user) return <Navigate to="/login" replace />;

  if (!profile) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-dark text-hacking-green font-mono">
        <div className="w-12 h-12 border-4 border-hacking-green/20 border-t-hacking-green rounded-full animate-spin mb-4" />
        <p className="animate-pulse">SYNCING_PROFILE...</p>
      </div>
    );
  }

  const last = profile.last_otp_verified_at ? Date.parse(profile.last_otp_verified_at) : 0;
  const ageMs = Date.now() - (Number.isFinite(last) ? last : 0);
  const maxAgeMs = 12 * 60 * 60 * 1000;
  if (!last || ageMs > maxAgeMs) return <Navigate to="/login" replace />;
  
  return <>{children}</>;
};

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { profile, loading } = useAuth();
  if (loading) return null;
  if ((profile?.role || 'USER') !== 'ADMIN') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const GateRoute = () => {
  const params = useParams();
  const gateId = params.gateId || 'unknown';
  return <Module module={`gate:${gateId}` as any} title="Gate Runner" subtitle="Run sandbox jobs, track results and logs" />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Suspense fallback={<div className="h-screen w-screen flex items-center justify-center bg-dark text-hacking-green font-mono">LOADING_SYSTEM...</div>}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="marketplace" element={<Module module="marketplace" title="Marketplace" subtitle="Plans, licenses and purchases" />} />
              <Route path="community" element={<Module module="community" title="Community Chat" subtitle="Share bins, drops and report gate issues" />} />
              <Route path="bin-checker" element={<BinChecker />} />
              <Route path="invoices" element={<Module module="invoices" title="Facturas" subtitle="Transaction history & payment events" />} />
              <Route path="orders" element={<Module module="orders" title="Orders" subtitle="Purchase history and billing records" />} />
              <Route path="logs" element={<Module module="logs" title="Logs" subtitle="Process audit logs and activity trail" />} />
              <Route path="3d-checker" element={<Module module="3d-checker" title="3D Checker" subtitle="Validation workspace & system console" />} />
              <Route path="cookie-gen" element={<Module module="cookie-gen" title="Cookie Generator" subtitle="Workspace builder & output buffer" />} />
              <Route path="amex-scrapper" element={<Module module="amex-scrapper" title="AMEX Scrapper" subtitle="Extraction workspace & audit logs" />} />
              <Route path="gateway" element={<Module module="gateway" title="Gateway Extractor" subtitle="Pattern detection & reporting" />} />
              <Route path="payments/stripe" element={<Module module="payments-stripe" title="Stripe" subtitle="Integration status, webhooks and logs" />} />
              <Route path="payments/paypal" element={<Module module="payments-paypal" title="PayPal" subtitle="Integration status, webhooks and logs" />} />
              <Route path="payments/amazon" element={<Module module="payments-amazon" title="Amazon" subtitle="Integration status, webhooks and logs" />} />
              <Route path="gate/:gateId" element={<GateRoute />} />
              <Route path="wallet" element={<Wallet />} />
              <Route path="profile" element={<Profile />} />
              <Route path="top-up" element={<TopUp />} />
              <Route path="pricing" element={<TopUp />} />
              <Route path="faqs" element={<Module module="faqs" title="FAQs" subtitle="Knowledge base & quick start" />} />
              <Route path="gates" element={<Module module="gates" title="Gates OPS" subtitle="Availability matrix & node signals" />} />
              <Route path="settings" element={<Settings />} />
              <Route
                path="admin"
                element={
                  <AdminRoute>
                    <Admin />
                  </AdminRoute>
                }
              />
              <Route path="*" element={<div className="p-10 text-hacking-green font-mono uppercase tracking-widest">404: MODULE_NOT_FOUND</div>} />
            </Route>
          </Routes>
        </Suspense>
      </Router>
    </AuthProvider>
  );
}

export default App;
