import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppLayout } from "@/components/layout";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import AuthPage from "@/pages/auth";
import { AiPage, AppointmentsPage, BillingPage, ChatPage, HospitalsPage, PatientsPage, PharmacyPage, PrescriptionsPage, SettingsPage, UsersPage } from "@/pages/management";

const queryClient = new QueryClient();

function ProtectedRoute({ component: Component, path }: { component: React.ComponentType; path: string }) {
  const { isAuthenticated } = useAuth();
  return <Route path={path}>{() => isAuthenticated ? <AppLayout><Component /></AppLayout> : <Redirect to="/" />}</Route>;
}

function AppRoutes() {
  const { isAuthenticated } = useAuth();
  return (
    <Switch>
      <Route path="/">{() => isAuthenticated ? <Redirect to="/dashboard" /> : <AuthPage />}</Route>
      <ProtectedRoute path="/dashboard" component={Dashboard} />
      <ProtectedRoute path="/hospitals" component={HospitalsPage} />
      <ProtectedRoute path="/users" component={UsersPage} />
      <ProtectedRoute path="/patients" component={PatientsPage} />
      <ProtectedRoute path="/appointments" component={AppointmentsPage} />
      <ProtectedRoute path="/pharmacy" component={PharmacyPage} />
      <ProtectedRoute path="/prescriptions" component={PrescriptionsPage} />
      <ProtectedRoute path="/billing" component={BillingPage} />
      <ProtectedRoute path="/ai" component={AiPage} />
      <ProtectedRoute path="/chat" component={ChatPage} />
      <ProtectedRoute path="/settings" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}>
            <AppRoutes />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
