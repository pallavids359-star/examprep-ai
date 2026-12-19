import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { choiceKey } from "../../context/ExamContext";
import { useAuth } from "../../context/AuthContext";
import { ExamProvider, useExam } from "../../context/ExamContext";

const LINKS = [
  { to: "/dashboard", label: "Dashboard", icon: "M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10" },
  { to: "/practice", label: "Practice", icon: "M5 4h11l3 3v13H5zM9 10h6M9 14h6" },
  { to: "/mock-tests", label: "Mock tests", icon: "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z" },
  { to: "/pyqs", label: "PYQs", icon: "M4 19.5V5a2 2 0 012-2h12v16H6a2 2 0 00-2 2zM4 19.5A2 2 0 006 21h12M8 7h6M8 11h6" },
  { to: "/live-tests", label: "Live tests", icon: "M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 100 8 4 4 0 000-8z" },
  { to: "/assignments", label: "Assignments", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 14l2 2 4-4" },
  { to: "/results", label: "My results", icon: "M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3" },
  { to: "/analytics", label: "Analytics", icon: "M4 20V10M10 20V4M16 20v-6M2 20h20" },
  { to: "/guide", label: "User guide", icon: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.1 9a3 3 0 015.8 1c0 2-3 2.5-3 4.5M12 17.5h.01" },
  { to: "/revise", label: "Revise", icon: "M4 4v6h6M20 20v-6h-6M5.5 15a7.5 7.5 0 0013.5 2M18.5 9A7.5 7.5 0 005 7" },
];
// Phone: the 4 main tabs in the bottom bar; everything else is under "More"
const TABS = ["/dashboard", "/practice", "/live-tests", "/assignments"];
const SHORT = { "/dashboard": "Home", "/live-tests": "Live" };
const MORE_ICON = "M4 6h16M4 12h16M4 18h16";
const PROFILE_ICON = "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21v-1a6 6 0 016-6h4a6 6 0 016 6v1";

const ADMIN_ICON = "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z";

const initials = (name = "") => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

function Icon({ path }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function Logo({ compact }) {
  return (
    <Link to="/dashboard" className="flex items-center gap-2 font-display font-extrabold text-slate-900">
      <img src="/genprep-icon.png" alt="" className="h-9 w-9 rounded-lg" />
      <span className={compact ? "hidden sm:inline" : ""}>
        GenPrep
      </span>
    </Link>
  );
}

// Exam switcher: one tap between NEET, JEE and KCET (gold = the exam you're preparing for)
function ExamPicker({ full }) {
  const { exams, examId, setExamId } = useExam();
  if (exams.length === 0) return null;
  return (
    <div
      role="radiogroup"
      aria-label="Exam"
      className={`grid gap-1 rounded-2xl bg-[#efe6d2]/60 p-1 ring-1 ring-[#e7dcc3] ${full ? "w-full" : ""}`}
      style={{ gridTemplateColumns: `repeat(${exams.length}, minmax(0, 1fr))` }}
    >
      {exams.map((e) => {
        const on = e._id === examId;
        return (
          <button
            key={e._id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => !on && setExamId(e._id)}
            className={`rounded-xl font-display font-extrabold tracking-wide transition ${full ? "py-2 text-sm" : "px-2.5 py-1 text-xs"} ${
              on ? "bg-[#17140f] text-[#e5c372] shadow-sm" : "text-[#6b604c] hover:bg-white hover:text-[#17140f]"
            }`}
          >
            {e.code}
          </button>
        );
      })}
    </div>
  );
}

function Shell() {
  const { user, logout } = useAuth();
  const { examId } = useExam();
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  if (!localStorage.getItem(choiceKey(user))) return <Navigate to="/welcome" replace />;

  const sideLink = ({ isActive }) => `gp-nav-link ${isActive ? "active" : ""}`;
  const moreActive = !TABS.some((t) => pathname.startsWith(t)) && LINKS.some((l) => pathname.startsWith(l.to)) || pathname.startsWith("/profile");
  const tabClass = ({ isActive }) => `gp-tab ${isActive ? "active" : ""}`;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Laptop: sidebar on the left */}
      <aside className="gp-sidebar fixed inset-y-0 left-0 z-30 hidden w-64 flex-col px-3 pb-4 lg:flex">
        <Link to="/dashboard" className="flex items-center gap-3 px-3 py-5">
          <img src="/genprep-icon.png" alt="" className="h-10 w-10 rounded-xl" />
          <span className="gp-brand text-xl">GenPrep</span>
        </Link>
        <div className="px-3">
          <p className="gp-label mb-1.5">Preparing for</p>
          <ExamPicker full />
        </div>
        <nav className="mt-5 flex-1 space-y-1" aria-label="Main">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={sideLink}>
              <Icon path={l.icon} />
              {l.label}
            </NavLink>
          ))}
          {false && user.role === "admin" && (
            <NavLink to="/admin" className={sideLink}>
              <Icon path={ADMIN_ICON} />
              Admin
            </NavLink>
          )}
        </nav>
        <div className="gp-user flex items-center gap-3 p-3">
          <Link to="/profile" title="My profile" className="flex min-w-0 flex-1 items-center gap-3">
            <span className="gp-avatar grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs">{initials(user.name)}</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-slate-900">{user.name}</span>
              <span className="block text-xs text-slate-500">View profile</span>
            </span>
          </Link>
          <button onClick={logout} className="gp-ghost-btn px-2.5 py-1.5 text-xs font-semibold">
            Log out
          </button>
        </div>
      </aside>

      {/* Phone and tablet: slim top bar */}
      <header className="gp-topbar sticky top-0 z-20 lg:hidden">
        <div className="flex h-14 items-center gap-3 px-4">
          <Logo compact />
          <div className="ml-auto flex items-center gap-2">
            {false && user.role === "admin" && (
              <Link to="/admin" className="hidden sm:block rounded-lg px-2 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Admin</Link>
            )}
            <ExamPicker />
            <Link to="/profile" title="My profile" className="gp-avatar grid h-8 w-8 place-items-center rounded-full text-xs">
              {initials(user.name)}
            </Link>
          </div>
        </div>
      </header>

      <main className="pb-24 lg:ml-64 lg:pb-0">
        {/* key: when the exam changes, the page reloads its data for the new exam */}
        <div key={`${examId}${pathname}`} className="gp-page-in">
          <Outlet key={examId} />
        </div>
      </main>

      {/* Phone: 4 main tabs + More */}
      <nav className="gp-tabbar lg:hidden fixed bottom-0 inset-x-0 z-20 flex" aria-label="Main">
        {TABS.map((to) => {
          const l = LINKS.find((x) => x.to === to);
          return (
            <NavLink key={to} to={to} className={tabClass}>
              <Icon path={l.icon} />
              {SHORT[to] || l.label}
            </NavLink>
          );
        })}
        <button type="button" onClick={() => setMore(true)} className={`gp-tab ${moreActive ? "active" : ""}`} aria-haspopup="dialog">
          <Icon path={MORE_ICON} />
          More
        </button>
      </nav>

      {more && (
        <>
          <div className="gp-sheet-backdrop lg:hidden" onClick={() => setMore(false)} />
          <div className="gp-more-sheet lg:hidden" role="dialog" aria-label="More">
            <div className="gp-grab" />
            <div className="grid grid-cols-3 gap-2.5">
              {[...LINKS.filter((l) => !TABS.includes(l.to)), { to: "/profile", label: "Profile", icon: PROFILE_ICON }].map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  onClick={() => setMore(false)}
                  className={({ isActive }) =>
                    `flex flex-col items-center gap-2 rounded-2xl px-2 py-4 text-center text-[13px] font-semibold ring-1 ${isActive ? "bg-[#17140f] text-[#e5c372] ring-[#17140f]" : "bg-white text-slate-800 ring-[#efe6d2]"}`
                  }
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-b from-[#f3e3b8] to-[#e2c47e] text-[#17140f]">
                    <Icon path={l.icon} />
                  </span>
                  {l.label}
                </NavLink>
              ))}
            </div>
            <button type="button" onClick={() => { setMore(false); logout(); }} className="mt-4 w-full rounded-2xl bg-white py-3.5 text-sm font-semibold text-rose-700 ring-1 ring-rose-100">
              Log out
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function StudentLayout() {
  return (
    <ExamProvider>
      <Shell />
    </ExamProvider>
  );
}