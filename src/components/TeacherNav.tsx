// Shared top navigation for the teacher area. Renders the brand, a proper
// tab bar (Dashboard / Students / Messages) with the active tab highlighted,
// and the account controls. Used on every teacher page so navigation is
// identical everywhere.
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, LogOut, MessageCircle, NotebookPen, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useUnreadCount } from "@/lib/messaging";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/teacher/students", label: "Students", icon: Users, exact: false },
  { to: "/teacher/messages", label: "Messages", icon: MessageCircle, exact: false },
];

// Private homework dashboard (the local "Verbling Students" folder) served by
// _start_dashboard.command on the teacher's own Mac (127.0.0.1 only). Opening a
// local file:// from the web app is blocked by browsers, so we point at the
// local server instead. Teacher-only; harmless for anyone else (it just won't
// resolve for them). Launch the server first via the .command launcher.
const HOMEWORK_DASHBOARD_URL = "http://localhost:8787/00%20-%20Dashboard.html";

export function TeacherNav() {
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  const unread = useUnreadCount("teacher");

  return (
    <header className="border-b bg-card">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1d3557] text-sm font-bold text-white">Y</span>
          French with Yves <span className="text-[#1d3557]">· Teacher</span>
        </Link>

        <nav aria-label="Teacher sections" className="order-last w-full sm:order-none sm:w-auto">
          <div className="inline-flex w-full items-center gap-1 rounded-xl bg-muted p-1 sm:w-auto">
            {TABS.map((t) => {
              const active = t.exact ? pathname === t.to : pathname.startsWith(t.to);
              const Icon = t.icon;
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors sm:flex-none",
                    active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                  {t.to === "/teacher/messages" && unread > 0 && (
                    <span
                      aria-label={`${unread} unread message${unread === 1 ? "" : "s"}`}
                      className="ml-0.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[#e63946] px-1.5 text-xs font-bold leading-none text-white"
                    >
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </Link>
              );
            })}
            <a
              href={`${HOMEWORK_DASHBOARD_URL}?from=${encodeURIComponent(typeof window !== "undefined" ? window.location.origin : "")}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open your private homework dashboard (run _start_dashboard.command on your Mac first)"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground sm:flex-none"
            >
              <NotebookPen className="h-4 w-4" />
              Homework
            </a>
          </div>
        </nav>

        <div className="flex items-center gap-2 text-sm sm:gap-3">
          <span className="hidden text-muted-foreground md:inline">{user?.email}</span>
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
    </header>
  );
}
