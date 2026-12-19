import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../../../api/axios";
import { PageHeader } from "../../../components/ui/ui";
import Loading from "../../../components/ui/Loading";
import { toast } from "../../../components/ui/Toaster";
import { goFullScreen, leaveFullScreen } from "../../../utils/fullScreen";

// The three exams are always shown; one with no papers yet says so
const EXAMS = [
  { code: "NEET", name: "NEET", tag: "Medical entrance", ring: "from-emerald-300 to-emerald-600" },
  { code: "JEE", name: "JEE Main", tag: "Engineering entrance", ring: "from-[#e5c372] to-[#b8862b]" },
  { code: "KCET", name: "KCET", tag: "Karnataka CET", ring: "from-sky-300 to-sky-600" },
];
const hours = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : m === 60 ? "1 hour" : `${m / 60} hours`);
const subjectMinutes = (s) => Math.max(5, Math.round((s.minutes * Math.min(s.count, s.perSet)) / s.perSet));

// PYQs: pick an exam, then a year's paper, then practise it (full screen, like a mock test)
export default function PreviousYearPapers() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [code, setCode] = useState("");
  const [paper, setPaper] = useState(null); // the year whose practice options are open
  const [error, setError] = useState("");
  const [starting, setStarting] = useState("");

  useEffect(() => {
    api
      .get("/tests/pyq")
      .then((res) => {
        setData(res.data.exams || []);
        // the only exam with papers opens by itself
        if ((res.data.exams || []).length === 1) setCode(res.data.exams[0].code);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  const papersOf = (c) => (data || []).find((e) => e.code === c);
  const exam = papersOf(code);

  // Starts straight from the click, so full screen is allowed
  const start = async (subject) => {
    goFullScreen();
    const key = subject?._id || "full";
    setStarting(key);
    try {
      const res = await api.post("/tests/pyq/start", { examId: exam.examId, year: paper.year, subjectId: subject?._id });
      if (res.data.resumed) toast("You already have a test in progress, so it opens first.");
      navigate(`/attempt/${res.data.attemptId}`);
    } catch (err) {
      leaveFullScreen();
      toast(getErrorMessage(err), "error");
      setStarting("");
    }
  };

  return (
    <div className="bg-slate-50">
      <main className="mx-auto max-w-[1600px] px-4 py-6 md:py-8">
        <PageHeader eyebrow="Previous year questions" title="PYQs" subtitle="Real questions from past exams. Pick an exam, then a paper, and practise it like the real test." />

        {error && <div className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {!data && !error && <Loading />}

        {/* 1. Exam */}
        {data && (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {EXAMS.map((e) => {
              const has = papersOf(e.code);
              const on = e.code === code;
              return (
                <button
                  key={e.code}
                  type="button"
                  disabled={!has}
                  onClick={() => setCode(on ? "" : e.code)}
                  aria-pressed={on}
                  className={`gp-card flex items-center gap-4 p-5 text-left transition ${has ? "gp-card-hover" : "cursor-not-allowed opacity-60"} ${on ? "ring-2 ring-[#c9a24a]" : ""}`}
                >
                  <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b ${e.ring} font-display text-sm font-extrabold text-[#17140f] shadow ${has ? "" : "grayscale"}`}>{e.code}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-slate-500">{e.tag}</span>
                    <span className="block text-xl font-extrabold text-slate-900">{e.name}</span>
                    <span className="block text-sm text-slate-500">{has ? `${has.years.length} paper${has.years.length === 1 ? "" : "s"} · ${has.years.map((y) => y.year).join(", ")}` : "No papers yet · coming soon"}</span>
                  </span>
                  {has && <span className={`text-xl transition ${on ? "rotate-90 text-[#b8862b]" : "text-slate-400"}`}>›</span>}
                </button>
              );
            })}
          </div>
        )}

        {/* 2. Papers of that exam, by year */}
        {exam && (
          <section className="mt-8">
            <h2 className="text-xl font-extrabold text-slate-900">{exam.name} papers</h2>
            <p className="mt-1 text-sm text-slate-500">Click a paper to practise it.</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {exam.years.map((y) => (
                <button key={y.year} type="button" onClick={() => setPaper(y)} className="gp-card gp-card-hover group flex flex-col p-5 text-left">
                  <span className="flex items-start justify-between gap-3">
                    <span>
                      <span className="block text-xs font-bold uppercase tracking-widest text-[#b8862b]">{exam.name}</span>
                      <span className="block font-display text-4xl font-extrabold text-slate-900">{y.year}</span>
                    </span>
                    <span className="gp-chip">{y.total.toLocaleString("en-IN")} questions</span>
                  </span>
                  <span className="mt-3 flex flex-wrap gap-2">
                    {y.subjects.map((s) => (
                      <span key={s._id} className="rounded-full bg-[#f3ecdc] px-3 py-1 text-xs font-semibold text-slate-700">
                        {s.name} · {s.count}
                      </span>
                    ))}
                  </span>
                  <span className="mt-4 flex items-center justify-between border-t border-[#efe6d2] pt-3 text-sm">
                    <span className="text-slate-500">
                      Full paper: {y.full.questions} questions · {hours(y.full.minutes)}
                    </span>
                    <span className="font-bold text-slate-900 transition group-hover:translate-x-0.5">Practise →</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {data && !data.length && (
          <p className="gp-card mt-6 px-5 py-8 text-center text-sm text-slate-500">
            No previous year papers yet. Meanwhile, try a <Link to="/mock-tests" className="font-semibold underline">mock test</Link>.
          </p>
        )}
      </main>

      {/* 3. Practice options for the chosen paper */}
      {/* Drawn on top of the whole page (outside the layout), so it covers the full screen */}
      {paper && exam && createPortal(
        <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-[#17140f]/50 p-4 backdrop-blur-sm" onClick={() => !starting && setPaper(null)} role="dialog" aria-modal="true" aria-label={`${exam.name} ${paper.year}`}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#fffdf8] p-6 shadow-2xl md:p-8" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#b8862b]">Previous year paper</p>
                <h2 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
                  {exam.name} {paper.year}
                </h2>
                <p className="mt-1 text-sm text-slate-500">{paper.total.toLocaleString("en-IN")} real questions from this year. Each attempt gives a fresh set.</p>
              </div>
              <button type="button" onClick={() => setPaper(null)} disabled={Boolean(starting)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-[#f3ecdc]">
                ✕
              </button>
            </div>

            <div className="mt-5 rounded-2xl bg-[#f6efe0] px-4 py-3 text-sm text-slate-700">
              <b>Rules, like the real exam:</b> the test opens in <b>full screen</b> with a timer. Each correct answer +4, each wrong answer −1. Leaving full screen or switching to another app or tab is counted; <b>after 3 times the test is submitted automatically</b>.
            </div>

            <p className="mt-5 text-sm font-semibold text-slate-900">Choose what to practise</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => start(null)}
                disabled={Boolean(starting)}
                className="flex flex-col items-start rounded-2xl bg-[#17140f] p-4 text-left text-white shadow transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60 sm:col-span-2"
              >
                <span className="text-xs font-bold uppercase tracking-widest text-[#e5c372]">Full paper</span>
                <span className="mt-1 text-lg font-bold">
                  {paper.full.questions} questions · {hours(paper.full.minutes)}
                </span>
                <span className="text-sm text-white/70">{paper.subjects.map((s) => `${s.name} ${Math.min(s.count, s.perSet)}`).join(" · ")}</span>
                <span className="mt-3 text-sm font-bold text-[#e5c372]">{starting === "full" ? "Starting…" : "I agree, start →"}</span>
              </button>
              {paper.subjects.map((s) => (
                <button
                  key={s._id}
                  type="button"
                  onClick={() => start(s)}
                  disabled={Boolean(starting)}
                  className="flex flex-col items-start rounded-2xl border border-[#e7dcc3] bg-white p-4 text-left transition hover:border-[#c9a24a] active:scale-[0.98] disabled:opacity-60"
                >
                  <span className="text-xs font-bold uppercase tracking-widest text-[#b8862b]">{s.name} only</span>
                  <span className="mt-1 text-lg font-bold text-slate-900">
                    {Math.min(s.count, s.perSet)} questions · {hours(subjectMinutes(s))}
                  </span>
                  <span className="mt-3 text-sm font-bold text-slate-900">{starting === s._id ? "Starting…" : "I agree, start →"}</span>
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
