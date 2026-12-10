import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import api, { getErrorMessage } from "../../../api/axios";
import AdminLayout from "../../../components/layout/AdminLayout";
import BackLink from "../../../components/layout/BackLink";
import AssignmentPicker from "../../assignments/components/AssignmentPicker";
import SwapDialog from "../../../components/question-picking/SwapDialog";
import PaperQuestionCard, { PaperToolbar } from "../../../components/question-picking/PaperQuestionCard";
import { askConfirm } from "../../../components/ui/ConfirmDialog";
import { toast } from "../../../components/ui/Toaster";
import { CLASS_LABELS, FORMAT_SHORT, Pill, STATE } from "../../../components/questions/assignmentHelpers";

const input = "w-full rounded-xl border border-[#e7dcc3] bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#c9a24a] focus:ring-4 focus:ring-[#e5c372]/30";

// Admin: check a mock test's questions (swap, remove, add, reorder), edit details, publish
// Same page and steps as an assignment's review
export default function MockTestReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const base = `/admin/tests/${id}`;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [showSolutions, setShowSolutions] = useState(false);
  const [swapDialog, setSwapDialog] = useState(null);
  const [swapFormats, setSwapFormats] = useState([]);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const shortages = location.state?.shortages || [];
  const [picking, setPicking] = useState(Boolean(location.state?.pick));

  const load = useCallback(() => {
    api
      .get(base)
      .then((res) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [base]);
  useEffect(load, [load]);

  const t = data?.test;
  const questions = data?.questions || [];
  const editable = t?.editable;

  const run = async (key, fn, ok) => {
    setBusy(key);
    try {
      await fn();
      if (ok) toast(ok);
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setBusy("");
    }
  };

  // Swap from the pop-up: { choices } = GenPrep picks, { newQuestionId } = the admin picked
  const swapWith = async (q, body) => {
    setBusy(`swap-${q._id}`);
    try {
      const res = await api.post(`${base}/swap`, { questionId: q._id, ...body });
      // a question from another subject moves to that subject's section, so reload the order
      if (res.data.question.subject !== q.subject) load();
      else
        setData((d) => {
          const qs = [...d.questions];
          qs[res.data.position] = res.data.question;
          return { ...d, questions: qs };
        });
      toast(`Question ${res.data.position + 1} swapped`);
      return true;
    } catch (err) {
      toast(getErrorMessage(err), "error");
      return false;
    } finally {
      setBusy("");
    }
  };

  const move = (i, dir) =>
    run("move", async () => {
      const qs = [...questions];
      [qs[i], qs[i + dir]] = [qs[i + dir], qs[i]];
      await api.put(base, { questionIds: qs.map((x) => x._id) });
      setData((d) => ({ ...d, questions: qs }));
    });

  const removeQ = (q) =>
    run(
      `rm-${q._id}`,
      async () => {
        const ids = questions.filter((x) => x._id !== q._id).map((x) => x._id);
        await api.put(base, { questionIds: ids });
        setData((d) => ({ ...d, questions: d.questions.filter((x) => x._id !== q._id), test: { ...d.test, totalQuestions: ids.length } }));
      },
      "Removed"
    );

  const publish = async () => {
    const ok = await askConfirm(`Publish "${t.title}"? Every ${t.exam} student can see and start it right away.`, { confirmText: "Publish" });
    if (!ok) return;
    run("publish", async () => {
      await api.post(`${base}/publish`);
      load();
    }, "Published. Students can see it now.");
  };
  const unpublish = () =>
    run("unpublish", async () => {
      await api.post(`${base}/unpublish`);
      load();
    }, "Moved back to draft");
  const remove = async () => {
    const ok = await askConfirm("Delete this mock test? Students can no longer start it, but old results stay.", { confirmText: "Delete", danger: true });
    if (!ok) return;
    run("delete", async () => {
      await api.delete(base);
      navigate("/admin/tests");
    }, "Deleted");
  };

  const startEdit = () => {
    setForm({ title: t.title, instructions: t.instructions || "", durationMinutes: t.durationMinutes, maxAttempts: t.maxAttempts || 0 });
    setEditing(true);
  };
  const saveEdit = () =>
    run("save", async () => {
      await api.put(base, form);
      setEditing(false);
      load();
    }, "Saved");

  if (error) {
    return (
      <AdminLayout>
        <BackLink to="/admin/tests">Mock tests</BackLink>
        <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      </AdminLayout>
    );
  }
  if (!t) {
    return (
      <AdminLayout>
        <div className="space-y-4">
          <div className="gp-card h-40 animate-pulse bg-white/60" />
          <div className="gp-card h-64 animate-pulse bg-white/60" />
        </div>
      </AdminLayout>
    );
  }

  const st = t.status === "draft" ? STATE.draft : STATE.published;
  const levels = ["easy", "medium", "hard"].map((l) => [l, questions.filter((q) => q.difficulty === l).length]);
  const s = t.settings || {};
  const diffText = s.difficulty?.mode === "custom" ? `${s.difficulty.easy}% easy · ${s.difficulty.medium}% medium · ${s.difficulty.hard}% hard` : s.difficulty?.mode === "any" ? "Any difficulty" : s.pickMode === "manual" ? "Hand-picked" : "Equal difficulty";
  const subjectsInPaper = [...new Set(questions.map((q) => q.subject))];
  const many = subjectsInPaper.length > 1;
  const ms = t.markingScheme || {};

  return (
    <AdminLayout>
      <BackLink to="/admin/tests">Mock tests</BackLink>

      {/* Header */}
      <section className="gp-hero mt-4 p-6 md:p-8">
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-amber-100 ring-1 ring-amber-200/30">{t.exam}</span>
              {(subjectsInPaper.length ? subjectsInPaper : t.subjects).map((name) => (
                <span key={name} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-amber-100 ring-1 ring-amber-200/30">
                  {name}
                </span>
              ))}
              <Pill cls={st.cls}>{st.label}</Pill>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-white md:text-3xl">{t.title}</h1>
            <p className="gp-muted mt-1.5 text-sm">
              {t.durationMinutes} min · {t.maxAttempts ? `${t.maxAttempts} attempt${t.maxAttempts === 1 ? "" : "s"} per student` : "Unlimited attempts"} · +{ms.correct ?? 4} / {ms.incorrect ?? -1} marks
            </p>
            <p className="gp-muted mt-1 text-xs">
              {CLASS_LABELS[s.classLevel] || ""} · {diffText}
              {s.formats?.length ? ` · ${s.formats.map((f) => FORMAT_SHORT[f] || f).join(", ")}` : " · All question types"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {t.status === "draft" ? (
              <button onClick={publish} disabled={busy === "publish" || !questions.length} className="gp-gold-btn px-5 py-2.5 text-sm disabled:opacity-60">
                {busy === "publish" ? "Publishing…" : "Publish →"}
              </button>
            ) : (
              editable && (
                <button onClick={unpublish} disabled={busy === "unpublish"} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
                  Take back
                </button>
              )
            )}
            <button onClick={startEdit} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
              Edit details
            </button>
            <button onClick={remove} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-500/10">
              Delete
            </button>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-amber-200/20">
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-200/70">Questions</p>
            <p className="font-display text-2xl font-extrabold text-white">{questions.length}</p>
          </div>
          {levels.map(([l, n]) => (
            <div key={l} className="rounded-2xl bg-white/5 p-3 ring-1 ring-amber-200/20">
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-200/70">{l}</p>
              <p className="font-display text-2xl font-extrabold text-white">{n}</p>
            </div>
          ))}
          <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-amber-200/20">
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-200/70">Attempts</p>
            <p className="font-display text-2xl font-extrabold text-white">{t.attempts}</p>
          </div>
        </div>
      </section>

      {shortages.length > 0 && t.status === "draft" && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <b>Not enough questions matched in:</b> {shortages.map((x) => `${x.chapter} (${x.got}/${x.wanted})`).join(", ")}. Try more chapters, any difficulty or more question types.
        </div>
      )}
      {!editable && <div className="mt-4 rounded-2xl border border-[#e7dcc3] bg-[#fffdf8] px-4 py-3 text-sm text-slate-600">Students have started, so the questions are locked. You can still change the title, time, attempts and instructions.</div>}

      {/* Edit details */}
      {editing && form && (
        <section className="gp-card mt-4 p-5 md:p-6">
          <h2 className="text-lg font-bold text-slate-900">Edit details</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <label className="block md:col-span-3">
              <span className="gp-label">Title</span>
              <input className={`${input} mt-1.5`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </label>
            <label className="block">
              <span className="gp-label">Time (minutes)</span>
              <input type="number" min={1} max={360} className={`${input} mt-1.5`} value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
            </label>
            <label className="block">
              <span className="gp-label">Attempts per student (0 = unlimited)</span>
              <input type="number" min={0} max={50} className={`${input} mt-1.5`} value={form.maxAttempts} onChange={(e) => setForm({ ...form, maxAttempts: e.target.value })} />
            </label>
          </div>
          <label className="mt-4 block">
            <span className="gp-label">Instructions</span>
            <textarea className={`${input} mt-1.5 min-h-[80px]`} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </label>
          <div className="mt-4 flex gap-2">
            <button onClick={saveEdit} disabled={busy === "save"} className="gp-gold-btn px-5 py-2.5 text-sm">
              {busy === "save" ? "Saving…" : "Save"}
            </button>
            <button onClick={() => setEditing(false)} className="gp-ghost-btn px-4 py-2.5 text-sm font-semibold">
              Cancel
            </button>
          </div>
        </section>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-extrabold text-slate-900">Questions ({questions.length})</h2>
        {editable && !picking && (
          <button onClick={() => setPicking(true)} className="gp-gold-btn px-4 py-2 text-sm">
            + Add questions
          </button>
        )}
      </div>
      {editable && picking && <AssignmentPicker id={id} base={base} noun="test" count={questions.length} selected={questions} onChange={load} onClose={() => setPicking(false)} />}

      <div className="mt-4 space-y-3">
        {!questions.length && !picking && (
          <div className="gp-card grid place-items-center px-6 py-12 text-center">
            <p className="text-lg font-bold text-slate-900">No questions yet</p>
            <p className="mt-1 text-sm text-slate-500">Choose them from the question bank.</p>
            {editable && (
              <button onClick={() => setPicking(true)} className="gp-gold-btn mt-4 px-5 py-2.5 text-sm">
                + Add questions
              </button>
            )}
          </div>
        )}

        {!(picking && editable) && questions.length > 0 && <PaperToolbar showSolutions={showSolutions} setShowSolutions={setShowSolutions} />}
        {!(picking && editable) &&
          questions.map((q, i) => {
            const first = i === 0 || questions[i - 1].subject !== q.subject;
            const sameUp = i > 0 && questions[i - 1].subject === q.subject;
            const sameDown = i < questions.length - 1 && questions[i + 1].subject === q.subject;
            return (
              <div key={q._id} className="space-y-3">
                {many && first && (
                  <p className="pt-2 text-xs font-bold uppercase tracking-[0.2em] text-[#b8862b]">
                    {q.subject} · {questions.filter((x) => x.subject === q.subject).length} questions
                  </p>
                )}
                <PaperQuestionCard
                  q={q}
                  number={i + 1}
                  solutionOpen={showSolutions}
                  editable={editable}
                  busy={busy === `swap-${q._id}` || busy === `rm-${q._id}`}
                  disabled={busy === "move"}
                  onUp={sameUp ? () => move(i, -1) : null}
                  onDown={sameDown ? () => move(i, 1) : null}
                  onSwap={() => setSwapDialog(q)}
                  onRemove={() => removeQ(q)}
                />
              </div>
            );
          })}
        {swapDialog && (
          <SwapDialog
            q={swapDialog}
            number={questions.findIndex((x) => x._id === swapDialog._id) + 1}
            subjectName={swapDialog.subject || t.subjects.join(", ")}
            loadChapters={() =>
              api.get(`${base}/browse`, { params: { allChapters: 1 } }).then((r) => {
                setSwapFormats(r.data.formats || []);
                return r.data.chapters;
              })
            }
            formats={swapFormats}
            inPaper={new Set(questions.map((x) => String(x._id)))}
            loadCandidates={(c, pg) =>
              api
                .get(`${base}/browse`, {
                  params: { allChapters: 1, classLevel: c.classLevel || undefined, chapterId: c.chapterId || undefined, topicId: c.topicId || undefined, difficulty: c.difficulty || undefined, format: c.format || undefined, page: pg },
                })
                .then((r) => r.data)
            }
            onAuto={(c) => swapWith(swapDialog, { choices: c })}
            onPick={(n) => swapWith(swapDialog, { newQuestionId: n._id })}
            onClose={() => setSwapDialog(null)}
          />
        )}
        {t.status === "draft" && questions.length > 0 && (
          <div className="gp-card flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-sm text-slate-600">
              Happy with these <b>{questions.length}</b> questions?
            </p>
            <button onClick={publish} disabled={busy === "publish"} className="gp-gold-btn px-5 py-2.5 text-sm">
              Publish to {t.exam} students →
            </button>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
