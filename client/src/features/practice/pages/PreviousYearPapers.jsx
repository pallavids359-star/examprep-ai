import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../../../api/axios";
import { PageHeader } from "../../../components/ui/ui";
import Loading from "../../../components/ui/Loading";
import { toast } from "../../../components/ui/Toaster";
import { goFullScreen, leaveFullScreen } from "../../../utils/fullScreen";
import { useExam } from "../../../context/ExamContext";

// The three exams are always shown; one with no papers yet says so
const EXAMS = [
  { code: "NEET", name: "NEET", tag: "Medical entrance", ring: "from-emerald-300 to-emerald-600" },
  { code: "JEE", name: "JEE Main", tag: "Engineering entrance", ring: "from-[#e5c372] to-[#b8862b]" },
  { code: "KCET", name: "KCET", tag: "Karnataka CET", ring: "from-sky-300 to-sky-600" },
];
const hours = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : m === 60 ? "1 hour" : `${m / 60} hours`);

const Folder = ({ open }) => (
  <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-[#c9a24a]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {open ? <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v1H7.5a2 2 0 00-1.9 1.4L3 19V7zM3 19l2.6-7.6A2 2 0 017.5 10H21l-2.7 7.7A2 2 0 0116.4 19H3z" /> : <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />}
  </svg>
);

// PYQs: exam → year folders → the real papers → practise one (full screen, like a mock test)
export default function PreviousYearPapers() {
  const navigate = useNavigate();
  const { examId: sidebarExamId, setExamId } = useExam() || {};
  const [data, setData] = useState(null);
  const [code, setCode] = useState("");
  const [openYears, setOpenYears] = useState([]);
  const [chosen, setChosen] = useState(null); // { year, paper } whose practice options are open
  const [error, setError] = useState("");
  const [starting, setStarting] = useState("");

  useEffect(() => {
    api
      .get("/tests/pyq")
      .then((res) => {
        const exams = res.data.exams || [];
        setData(exams);
        // the only exam with papers opens by itself; its years stay closed until the student opens one
        if (exams.length === 1) setCode(exams[0].code);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  const papersOf = (c) => (data || []).find((e) => e.code === c);
  const exam = papersOf(code);
  const toggleYear = (y) => setOpenYears((list) => (list.includes(y) ? list.filter((x) => x !== y) : [...list, y]));

  // Starts straight from the click, so full screen is allowed
  const start = async (subject) => {
    goFullScreen();
    // Results and Analytics follow the exam chosen in the sidebar, so switch it to this paper's exam
    if (setExamId && String(sidebarExamId) !== String(exam.examId)) setExamId(String(exam.examId));
    setStarting(subject?._id || "full");
    try {
      const res = await api.post("/tests/pyq/start", { examId: exam.examId, year: chosen.year, paper: chosen.paper.key, subjectId: subject?._id });
      if (res.data.resumed) toast("You already have a test in progress, so it opens first.");
      navigate(`/attempt/${res.data.attemptId}`);
    } catch (err) {
      leaveFullScreen();
      toast(getErrorMessage(err), "error");
      setStarting("");
    }
  };

  const p = chosen?.paper;

  return (
    <div className="bg-slate-50">
      <main className="mx-auto max-w-[1600px] px-4 py-6 md:py-8">
        <PageHeader eyebrow="Previous year questions" title="PYQs" subtitle="Real exam papers from past years. Pick an exam, open a year and practise a paper like the real test." />

        {error && <div className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {!data && !error && <Loading />}

        {/* 1. Exam */}
        {data && (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {EXAMS.map((e) => {
              const has = papersOf(e.code);
              const on = e.code === code;
              const count = has ? has.years.reduce((n, y) => n + y.papers.length, 0) : 0;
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
                    <span className="block text-sm text-slate-500">{has ? `${count} paper${count === 1 ? "" : "s"} · ${has.years.map((y) => y.year).join(", ")}` : "No papers yet · coming soon"}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 2. Year folders, each with its papers */}
        {exam && (
          <section className="mt-8 space-y-3">
            {exam.years.map((y) => {
              const open = openYears.includes(y.year);
              return (
                <div key={y.year} className="gp-card overflow-hidden">
                  <button type="button" onClick={() => toggleYear(y.year)} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-[#faf6ec]">
                    <Folder open={open} />
                    <span className="flex-1 text-lg font-bold text-slate-900">
                      {exam.name} {y.year}
                    </span>
                    <span className="text-sm text-slate-500">
                      {y.papers.length} paper{y.papers.length === 1 ? "" : "s"}
                    </span>
                    <span className={`text-slate-400 transition ${open ? "rotate-180" : ""}`}>⌄</span>
                  </button>
                  {open && (
                    <div className="divide-y divide-[#f1e9d7] border-t border-[#efe6d2]">
                      {y.papers.map((paper) => (
                        <button key={paper.key} type="button" onClick={() => setChosen({ year: y.year, paper })} className="group flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left transition hover:bg-[#faf6ec]">
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-slate-900">{paper.name}</span>
                            <span className="block text-xs text-slate-500">{paper.subjects.map((s) => s.name).join(" · ")}</span>
                          </span>
                          {paper.coverage && <span className="gp-chip">{paper.coverage}</span>}
                          <span className="text-sm text-slate-500">
                            {paper.full.questions} questions · {hours(paper.full.minutes)}
                          </span>
                          <span className="text-sm font-bold text-slate-900 transition group-hover:translate-x-0.5">Practise →</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {data && !data.length && (
          <p className="gp-card mt-6 px-5 py-8 text-center text-sm text-slate-500">
            No previous year papers yet. Meanwhile, try a <Link to="/mock-tests" className="font-semibold underline">mock test</Link>.
          </p>
        )}
      </main>

      {/* 3. Practice options for the chosen paper, drawn over the whole page */}
      {p &&
        exam &&
        createPortal(
          <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-[#17140f]/50 p-4 backdrop-blur-sm" onClick={() => !starting && setChosen(null)} role="dialog" aria-modal="true" aria-label={`${exam.name} ${chosen.year} ${p.name}`}>
            <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#fffdf8] p-6 shadow-2xl md:p-8" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#b8862b]">
                    {exam.name} {chosen.year}
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-extrabold text-slate-900">{p.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {p.number ? `${p.total} real ${exam.name} ${chosen.year} questions, in the real paper's pattern.` : `The real paper: ${p.total} questions${p.coverage ? ` · ${p.coverage}` : ""}.`}
                  </p>
                </div>
                <button type="button" onClick={() => setChosen(null)} disabled={Boolean(starting)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-[#f3ecdc]">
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
                    {p.full.questions} questions · {hours(p.full.minutes)}
                  </span>
                  <span className="text-sm text-white/70">{p.subjects.map((s) => `${s.name} ${s.questions}`).join(" · ")}</span>
                  <span className="mt-3 text-sm font-bold text-[#e5c372]">{starting === "full" ? "Starting…" : "I agree, start →"}</span>
                </button>
                {p.subjects.map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => start(s)}
                    disabled={Boolean(starting)}
                    className="flex flex-col items-start rounded-2xl border border-[#e7dcc3] bg-white p-4 text-left transition hover:border-[#c9a24a] active:scale-[0.98] disabled:opacity-60"
                  >
                    <span className="text-xs font-bold uppercase tracking-widest text-[#b8862b]">{s.name} only</span>
                    <span className="mt-1 text-lg font-bold text-slate-900">
                      {s.questions} questions · {hours(s.minutes)}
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
