import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Building2, Users, UserSquare2, Calendar, Pill, FileText, Receipt, Bot, MessageSquare, Settings, LogOut, LayoutDashboard, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

interface NavItem { title: string; href: string; icon: React.ElementType; roles?: string[]; }

const navItems: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Hospitals", href: "/hospitals", icon: Building2, roles: ["super_admin"] },
  { title: "Staff & Users", href: "/users", icon: Users, roles: ["super_admin", "admin"] },
  { title: "Patients", href: "/patients", icon: UserSquare2, roles: ["super_admin", "admin", "doctor", "pharmacist"] },
  { title: "Appointments", href: "/appointments", icon: Calendar },
  { title: "Pharmacy", href: "/pharmacy", icon: Pill, roles: ["super_admin", "admin", "pharmacist", "doctor"] },
  { title: "Prescriptions", href: "/prescriptions", icon: FileText },
  { title: "Billing", href: "/billing", icon: Receipt, roles: ["super_admin", "admin", "pharmacist", "patient"] },
  { title: "AI Triage", href: "/ai", icon: Bot },
  { title: "Chat", href: "/chat", icon: MessageSquare },
  { title: "Settings", href: "/settings", icon: Settings },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const { data: me } = useGetMe({ query: { enabled: !!user } });
  const currentUser = me || user;
  const filteredNavItems = navItems.filter((item) => !item.roles || (currentUser && item.roles.includes(currentUser.role)));

  const NavLinks = () => <nav className="space-y-1 p-4">{filteredNavItems.map((item) => { const Icon = item.icon; const isActive = location === item.href || location.startsWith(`${item.href}/`); return <Link key={item.href} href={item.href}><Button variant={isActive ? "secondary" : "ghost"} className={`w-full justify-start gap-3 ${isActive ? "font-semibold" : "text-slate-500"}`}><Icon className="h-5 w-5" />{item.title}</Button></Link>; })}</nav>;

  return (
    <div className="flex min-h-screen bg-white text-slate-950">
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2 border-b border-slate-200 p-6"><div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-950 font-bold text-white">Q</div><span className="text-lg font-bold">Quantum Help Desk</span></div>
        <div className="flex-1 overflow-y-auto"><NavLinks /></div>
        <div className="border-t border-slate-200 p-4"><div className="mb-4 px-2"><p className="text-sm font-medium">{currentUser?.name}</p><p className="text-xs capitalize text-slate-500">{currentUser?.role.replace("_", " ")}</p></div><Button variant="outline" className="w-full justify-start gap-2 text-red-700" onClick={logout}><LogOut className="h-4 w-4" />Sign out</Button></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden"><span className="font-bold">Quantum</span><Sheet><SheetTrigger asChild><Button variant="ghost" size="icon"><Menu className="h-6 w-6" /></Button></SheetTrigger><SheetContent side="left" className="flex w-64 flex-col p-0"><div className="border-b p-6 font-bold">Quantum Help Desk</div><div className="flex-1 overflow-y-auto"><NavLinks /></div><div className="border-t p-4"><Button variant="outline" className="w-full" onClick={logout}>Sign out</Button></div></SheetContent></Sheet></header>
        <main className="flex-1 overflow-y-auto p-6 md:p-8"><div className="mx-auto max-w-6xl">{children}</div></main>
      </div>
    </div>
  );
}
