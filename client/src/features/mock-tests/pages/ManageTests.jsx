import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../../../api/axios";
import AdminLayout from "../../../components/layout/AdminLayout";
import { Hero, ICONS, Stat } from "../../../components/ui/premium";
import { Pill, STATE } from "../../../components/questions/assignmentHelpers";
import { askConfirm } from "../../../components/ui/ConfirmDialog";
import { toast } from "../../../components/ui/Toaster";

const TYPES = { chapter: "Chapter test", subject: "Subject test", full_syllabus: "Full mock", pyq: "Previous year", custom: "Custom" };
const TABS = [
  ["all", "All"],
  ["draft", "Drafts"],
  ["published", "Published"],
];

// Admin: every mock test, like the Assignments page
export default function ManageTests() {
  const [list, setList] = useState(null);
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [deleting, setDeleting] = useState("");
  const listRef = useRef(null);
  const showTab = (k) => {
    setTab((cur) => (cur === k ? "all" : k));
    setTimeout(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  useEffect(() => {
    api.get("/exams").then((res) => setExams(res.data.exams || res.data || [])).catch(() => {});
    api
      .get("/admin/tests")
      .then((res) => setList(res.data.tests))
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  const remove = async (t) => {
    const ok = await askConfirm(`Delete "${t.title}"? Students can no longer start it, but old results stay.`, { title: "Delete mock test?", confirmText: "Delete", danger: true });
    if (!ok) return;
    setDeleting(t._id);
    try {
      await api.delete(`/admin/tests/${t._id}`);
      setList((l) => l.filter((x) => x._id !== t._id));
      toast("Deleted");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setDeleting("");
    }
  };

  const examCode = (id) => exams.find((e) => String(e._id) === String(id))?.code || "";
  const inExam = useMemo(() => (list || []).filter((t) => !examId || String(t.examId) === examId), [list, examId]);
  const shown = inExam.filter((t) => tab === "all" || t.status === tab);
  const published = inExam.filter((t) => t.status === "published").length;
  const drafts = inExam.filter((t) => t.status === "draft").length;
  const attempts = inExam.reduce((n, t) => n + (t.stats?.attempts || 0), 0);

  return (
    <AdminLayout>
      <Hero
        eyebrow="For every student of the exam"
        title="Mock tests"
        subtitle="Choose the subjects, class, chapters, concepts, difficulty and question types. Check the questions, then publish."
        right={
          <Link to="/admin/tests/new" className="gp-gold-btn inline-flex items-center gap-2 px-5 py-3 text-sm">
            <span className="text-lg leading-none">+</span> New mock test
          </Link>
        }
      />

      {list && list.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
          <Stat label="Published" value={published} sub="students can take them" icon={ICONS.bolt} accent onClick={() => showTab("published")} active={tab === "published"} />
          <Stat label="Drafts" value={drafts} sub="waiting for you to publish" icon={ICONS.book} onClick={() => showTab("draft")} active={tab === "draft"} />
          <Stat label="Attempts" value={attempts} sub="tests taken so far" icon={ICONS.check} />
        </div>
      )}

      {error && <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {list && list.length > 0 && (
        <div ref={listRef} className="mt-8 flex scroll-mt-4 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-slate-900">Your mock tests</h2>
            {exams.length > 1 && (
              <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-[#e7dcc3]">
                {[["", "All exams"], ...exams.map((e) => [String(e._id), e.code])].map(([k, l]) => (
                  <button key={k || "all"} onClick={() => setExamId(k)} className={`rounded-full px-3 py-1 text-xs font-bold transition ${examId === k ? "bg-[#17140f] text-[#e5c372]" : "text-slate-600 hover:text-slate-900"}`}>
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-[#e7dcc3]" role="tablist">
            {TABS.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${tab === k ? "bg-[#17140f] text-[#e5c372]" : "text-slate-600 hover:text-slate-900"}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
      )}

      {!list && !error && (
        <div className="mt-6 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="gp-card h-36 animate-pulse bg-white/60" />
          ))}
        </div>
      )}

      {list && list.length === 0 && (
        <div className="gp-card mt-6 grid place-items-center px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-700">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={ICONS.sparkle} />
            </svg>
          </span>
          <h2 className="mt-4 text-xl font-bold text-slate-900">No mock tests yet</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">Make your first one in about a minute. You can check every question before students see it.</p>
          <Link to="/admin/tests/new" className="gp-gold-btn mt-5 px-5 py-2.5 text-sm">
            Create a mock test
          </Link>
        </div>
      )}

      {list && list.length > 0 && shown.length === 0 && <p className="gp-card mt-4 px-5 py-8 text-center text-sm text-slate-500">Nothing here.</p>}

      <div className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {shown.map((t) => {
          const st = t.status === "draft" ? STATE.draft : STATE.published;
          return (
            <div key={t._id} className="relative">
              <button
                type="button"
                onClick={() => remove(t)}
                disabled={deleting === t._id}
                title="Delete mock test"
                aria-label={`Delete ${t.title}`}
                className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
                </svg>
              </button>
              <Link to={`/admin/tests/${t._id}`} className="gp-card gp-card-hover group flex h-full flex-col p-5">
                <div className="flex flex-wrap items-center gap-2 pr-8">
                  {examCode(t.examId) && <span className="gp-chip">{examCode(t.examId)}</span>}
                  <span className="gp-chip">{TYPES[t.type] || "Mock test"}</span>
                  <Pill cls={st.cls}>{st.label}</Pill>
                </div>
                <p className="mt-2.5 text-lg font-bold leading-snug text-slate-900">{t.title}</p>
                <p className="mt-0.5 text-sm text-slate-500">{(t.sections || []).map((s) => s.name).join(", ") || "No questions yet"}</p>
                <div className="mt-4 flex items-end justify-between gap-3 border-t border-[#efe6d2] pt-3">
                  <div className="flex gap-5 text-sm">
                    <span>
                      <b className="font-display text-lg text-slate-900">{t.totalQuestions}</b> <span className="text-slate-500">questions</span>
                    </span>
                    {t.status === "published" && (
                      <span>
                        <b className="font-display text-lg text-slate-900">{t.stats?.attempts || 0}</b> <span className="text-slate-500">attempts</span>
                      </span>
                    )}
                  </div>
                  <span className="text-right text-xs text-slate-500">
                    {t.durationMinutes} min
                    <span className="block">{t.maxAttempts ? `${t.maxAttempts} attempt${t.maxAttempts === 1 ? "" : "s"} each` : "Unlimited attempts"}</span>
                  </span>
                </div>
              </Link>
            </div>
          );
        })}
      </div>
    </AdminLayout>
  );
}
