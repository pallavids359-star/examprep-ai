import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../../../api/axios";
import AdminLayout from "../../../components/layout/AdminLayout";
import BackLink from "../../../components/layout/BackLink";
import { ChapterStep, Choice, ClassChoices, ConceptStep, WizCard as Card } from "../../../components/question-picking/SyllabusSteps";
import { toast } from "../../../components/ui/Toaster";
import { useAuth } from "../../../context/AuthContext";
import { CLASS_LABELS, FORMAT_LABELS, JEE_ONLY } from "../../../components/questions/assignmentHelpers";
import QuestionTypeCounts, { cleanCounts, typedTotal } from "../../../components/questions/QuestionTypeCounts";
import { ModeBar, ModeModal, PaperPreview, StepsPanel } from "../../../components/ui/Wizard";

const input = "w-full rounded-xl border border-[#e7dcc3] bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#c9a24a] focus:ring-4 focus:ring-[#e5c372]/30";
const LEVELS = [
  ["easy", "Easy", "bg-emerald-500"],
  ["medium", "Medium", "bg-amber-500"],
  ["hard", "Hard", "bg-rose-500"],
];
const MAX_TOTAL = 300;
const MAX_SUBJECT = 200;
// Real paper sizes, offered as a quick choice
const REAL_COUNT = { NEET: { physics: 45, chemistry: 45, biology: 90, botany: 45, zoology: 45 }, JEE: { physics: 25, chemistry: 25, mathematics: 25, maths: 25 }, KCET: { physics: 60, chemistry: 60, mathematics: 60, biology: 60 } };
const realCount = (exam, subject) => REAL_COUNT[exam]?.[String(subject || "").toLowerCase()] || null;

// Admin: make a new mock test, step by step, exactly like a lecturer makes an assignment
const STEPS = [
  ["Subjects", "Exam, subjects and class"],
  ["Chapters", "Which chapters"],
  ["Concepts", "Optional"],
  ["Select questions", "Auto or by hand"],
  ["Preview & save", "Name and time"],
];

// Unfinished choices are kept in this browser, so going back by mistake loses nothing
const draftKey = (user) => `gp-mock-draft:${user?._id || user?.email || "me"}`;
const readDraft = (user) => {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(user)) || "null");
    return d && Date.now() - (d.savedAt || 0) < 14 * 864e5 ? d : null;
  } catch {
    return null;
  }
};

export default function MockTestForm() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [draft] = useState(() => readDraft(user));
  const d = (k, fallback) => (draft && draft[k] !== undefined ? draft[k] : fallback);
  const restore = useRef(draft); // chapters and concepts are put back once their list has loaded
  const [opts, setOpts] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [examId, setExamId] = useState(() => d("examId", ""));
  const [subjectIds, setSubjectIds] = useState(() => d("subjectIds", []));
  const [classLevel, setClassLevel] = useState(() => d("classLevel", "both"));
  const [chapters, setChapters] = useState(null);
  const [chapterIds, setChapterIds] = useState([]);
  const [topicIds, setTopicIds] = useState([]);
  const [pickMode, setPickMode] = useState(() => d("pickMode", "auto"));
  const [countMode, setCountMode] = useState(() => d("countMode", "per_subject"));
  const [perSubject, setPerSubject] = useState(() => d("perSubject", {}));
  const [perChapter, setPerChapter] = useState(() => d("perChapter", {}));
  const [diffMode, setDiffMode] = useState(() => d("diffMode", "equal"));
  const [pct, setPct] = useState(() => d("pct", { easy: 40, medium: 40, hard: 20 }));
  const [formats, setFormats] = useState(() => d("formats", []));
  const [formatCounts, setFormatCounts] = useState(() => d("formatCounts", {}));
  const [title, setTitle] = useState(() => d("title", ""));
  const [minutes, setMinutes] = useState(() => d("minutes", ""));
  const [maxAttempts, setMaxAttempts] = useState(() => d("maxAttempts", 0));
  const [instructions, setInstructions] = useState(() => d("instructions", ""));
  const [step, setStep] = useState(() => d("step", 1));
  const [modeAsked, setModeAsked] = useState(() => d("modeAsked", false));
  const [modeOpen, setModeOpen] = useState(false);

  // Exams, their subjects and question types
  useEffect(() => {
    api
      .get("/admin/tests/options", { params: examId ? { examId } : {} })
      .then((res) => {
        setOpts(res.data);
        if (!examId) setExamId(String(res.data.examId || ""));
        const subs = (res.data.subjects || []).map((s) => String(s._id));
        setFormats((cur) => cur.filter((f) => (res.data.formats || []).includes(f)));
        // Keep the subjects that belong to this exam; a new exam starts with all of them
        setSubjectIds((cur) => {
          const kept = cur.filter((id) => subs.includes(id));
          return kept.length ? kept : subs;
        });
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [examId]);

  // Chapters (with their concepts) of the chosen subjects
  const subjectKey = subjectIds.join(",");
  useEffect(() => {
    if (!subjectKey) {
      setChapters([]);
      return;
    }
    setChapters(null);
    api
      .get("/admin/tests/chapters", { params: { subjectIds: subjectKey } })
      .then((res) => {
        setChapters(res.data.chapters);
        const ok = new Set(res.data.chapters.map((c) => String(c._id)));
        const r = restore.current;
        if (r) {
          setChapterIds((r.chapterIds || []).filter((id) => ok.has(id)));
          setTopicIds(r.topicIds || []);
          restore.current = null;
        } else {
          setChapterIds((ids) => ids.filter((id) => ok.has(id)));
        }
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [subjectKey]);

  // Save every change
  const [restored, setRestored] = useState(Boolean(draft && (draft.step > 1 || draft.chapterIds?.length || draft.title)));
  useEffect(() => {
    if (restore.current || !chapters) return;
    const data = { examId, subjectIds, classLevel, chapterIds, topicIds, pickMode, countMode, perSubject, perChapter, diffMode, pct, formats, formatCounts, title, minutes, maxAttempts, instructions, step, modeAsked };
    try {
      localStorage.setItem(draftKey(user), JSON.stringify({ ...data, savedAt: Date.now() }));
    } catch {
      /* storage full or blocked */
    }
  }, [examId, subjectIds, classLevel, chapterIds, topicIds, pickMode, countMode, perSubject, perChapter, diffMode, pct, formats, formatCounts, title, minutes, maxAttempts, instructions, step, modeAsked, chapters, user]);
  const startOver = () => {
    try {
      localStorage.removeItem(draftKey(user));
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  const subjects = useMemo(() => (opts?.subjects || []).filter((s) => subjectIds.includes(String(s._id))), [opts, subjectIds]);
  const examCode = opts?.exams?.find((e) => String(e._id) === examId)?.code || "";
  const inClass = useMemo(() => (chapters || []).filter((c) => classLevel === "both" || String(c.classLevel) === classLevel), [chapters, classLevel]);
  const picked = (chapters || []).filter((c) => chapterIds.includes(String(c._id)));
  const chaptersOf = (sid) => (chapters || []).filter((c) => String(c.subjectId) === String(sid));
  const pickedOf = (sid) => picked.filter((c) => String(c.subjectId) === String(sid));

  // Changing the class drops chapters that are not in it
  useEffect(() => {
    if (!chapters) return;
    const ok = new Set(inClass.map((c) => String(c._id)));
    setChapterIds((ids) => ids.filter((id) => ok.has(id)));
  }, [inClass, chapters]);

  // Concepts of chapters that are no longer ticked go too
  useEffect(() => {
    if (!chapters) return;
    const ok = new Set(picked.flatMap((c) => c.topics.map((t) => String(t._id))));
    setTopicIds((ids) => ids.filter((id) => ok.has(id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterIds.join(","), chapters]);

  // A suggested count for each new subject (the real exam's number, or 20)
  useEffect(() => {
    if (!subjects.length) return;
    setPerSubject((cur) => {
      const next = { ...cur };
      let changed = false;
      for (const s of subjects) {
        if (next[s._id] === undefined) {
          next[s._id] = realCount(examCode, s.name) || 20;
          changed = true;
        }
      }
      return changed ? next : cur;
    });
  }, [subjects, examCode]);

  const toggle = (list, setList, id) => setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const countFor = (s) => (countMode === "per_subject" ? Number(perSubject[s._id]) || 0 : pickedOf(s._id).reduce((n, c) => n + (Number(perChapter[c._id]) || 0), 0));
  const total = subjects.reduce((n, s) => n + countFor(s), 0);
  const smallest = subjects.length ? Math.min(...subjects.map(countFor)) : 0;
  const pctSum = pct.easy + pct.medium + pct.hard;
  const manual = pickMode === "manual";
  const suggestedMinutes = Math.max(5, total || 60);
  const time = Number(minutes) || suggestedMinutes;

  // What each step needs before the next one
  const stepProblem = (n) => {
    if (n === 1) return !subjectIds.length ? "Choose at least one subject" : "";
    if (n === 2) {
      if (!chapterIds.length) return "Tick at least one chapter";
      const empty = subjects.find((s) => !pickedOf(s._id).length);
      return empty ? `Tick at least one ${empty.name} chapter, or untick ${empty.name} in step 1` : "";
    }
    if (n === 4 && !manual) {
      const zero = subjects.find((s) => countFor(s) < 1);
      if (zero) return `Enter how many ${zero.name} questions`;
      const big = subjects.find((s) => countFor(s) > MAX_SUBJECT);
      if (big) return `At most ${MAX_SUBJECT} ${big.name} questions`;
      if (total > MAX_TOTAL) return `At most ${MAX_TOTAL} questions in all`;
      if (typedTotal(formats, formatCounts) > smallest) return `The question types add up to ${typedTotal(formats, formatCounts)}, more than ${smallest} in a subject`;
      if (diffMode === "custom" && pctSum !== 100) return `Difficulty adds up to ${pctSum}%, it must be 100%`;
    }
    if (n === 5) {
      if (time < 1 || time > 360) return "Time must be between 1 and 360 minutes";
    }
    return "";
  };
  const problem = [1, 2, 4, 5].map(stepProblem).find(Boolean) || "";
  const doneSteps = [1, 2, 3, 4, 5].map((n) => n < step && !stepProblem(n));
  const goTo = (n) => {
    if (n > step) {
      for (let k = step; k < n; k++) {
        const why = stepProblem(k);
        if (why) {
          setStep(k);
          return toast(why, "error");
        }
      }
    }
    setStep(n);
    if (n === 4 && !modeAsked) setModeOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const paperRows = [
    ["Exam", examCode || "—"],
    ["Subjects", subjects.length ? subjects.map((s) => s.name).join(", ") : "—"],
    ["Class", CLASS_LABELS[classLevel]],
    ["Chapters", chapterIds.length ? `${chapterIds.length} chapter${chapterIds.length === 1 ? "" : "s"}` : "—"],
    ["Concepts", topicIds.length ? `${topicIds.length} chosen` : "All"],
    ["Questions", manual ? "Hand-picked" : subjects.length > 1 ? `${total} (${subjects.map((s) => `${s.name} ${countFor(s)}`).join(", ")})` : `${total}`],
    ...(manual ? [] : [["Difficulty", diffMode === "custom" ? `${pct.easy}% / ${pct.medium}% / ${pct.hard}%` : diffMode === "equal" ? "Equal" : "Any"]]),
    ["Time", `${time} min`],
    ["Attempts", Number(maxAttempts) ? `${maxAttempts} per student` : "Unlimited"],
  ];

  const create = async () => {
    if (problem) return toast(problem, "error");
    setSaving(true);
    try {
      const res = await api.post("/admin/tests", {
        title,
        instructions,
        pickMode,
        examId,
        subjectIds,
        classLevel,
        chapterIds,
        topicIds,
        countMode,
        perSubject,
        perChapter,
        difficulty: diffMode === "custom" ? { mode: "custom", ...pct } : { mode: diffMode },
        formats,
        formatCounts: cleanCounts(formats, formatCounts),
        durationMinutes: time,
        maxAttempts: Number(maxAttempts) || 0,
      });
      const { got, wanted, shortages } = res.data;
      try {
        localStorage.removeItem(draftKey(user));
      } catch {
        /* ignore */
      }
      if (manual) {
        toast("Saved. Now add your questions.");
        navigate(`/admin/tests/${res.data.test._id}`, { state: { pick: true } });
        return;
      }
      toast(got < wanted ? `Found ${got} of ${wanted} questions. Check them before publishing.` : `${got} questions ready. Check them, then publish.`, got < wanted ? "error" : "success");
      navigate(`/admin/tests/${res.data.test._id}`, { state: { shortages } });
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const pill = (on) => `rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${on ? "bg-[#17140f] text-[#e5c372]" : "bg-[#f3ecdc] text-slate-700 hover:bg-[#ece1c7]"}`;
  const stepper = (value, set, label) => (
    <div className="flex items-center rounded-xl border border-[#e7dcc3] bg-white">
      <button type="button" aria-label="Fewer" className="px-3 py-1.5 text-lg text-slate-500 hover:text-slate-900" onClick={() => set(Math.max(0, (Number(value) || 0) - 1))}>
        −
      </button>
      <input type="number" min={0} max={MAX_SUBJECT} aria-label={label} className="w-14 bg-transparent text-center font-display font-bold outline-none" value={value ?? 0} onChange={(e) => set(e.target.value)} />
      <button type="button" aria-label="More" className="px-3 py-1.5 text-lg text-slate-500 hover:text-slate-900" onClick={() => set((Number(value) || 0) + 1)}>
        +
      </button>
    </div>
  );

  return (
    <AdminLayout>
      <BackLink to="/admin/tests">Mock tests</BackLink>
      {restored && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          <span className="flex-1">↺ Your unfinished choices are back, just as you left them.</span>
          <button type="button" onClick={startOver} className="font-semibold underline">
            Start fresh
          </button>
          <button type="button" onClick={() => setRestored(false)} aria-label="Hide" className="text-amber-700">
            ✕
          </button>
        </div>
      )}
      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b8862b]">New mock test</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900 md:text-4xl">{STEPS[step - 1][0]}</h1>
        <p className="mt-1 text-slate-500">Step {step} of 5 · You'll see every question before students do.</p>
      </div>

      {error && <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <StepsPanel steps={STEPS} step={step} done={doneSteps} onGo={goTo} paper={paperRows} paperTitle="Your test" />
        <div className="min-w-0 space-y-5">
          {step === 1 && (
            <>
              <Card n="1a" title="Exam & subjects" hint="Tick one subject for a subject test, or several for a full mock">
                <span className="gp-label">Exam</span>
                <div className="mt-1.5 inline-flex w-full rounded-xl bg-[#f3ecdc] p-1 md:max-w-md">
                  {(opts?.exams || []).map((e) => (
                    <button
                      key={e._id}
                      type="button"
                      onClick={() => {
                        if (String(e._id) === examId) return;
                        setSubjectIds([]);
                        setChapterIds([]);
                        setTopicIds([]);
                        setExamId(String(e._id));
                      }}
                      className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold transition ${String(e._id) === examId ? "bg-gradient-to-b from-[#e5c372] to-[#b8862b] text-[#17140f] shadow" : "text-slate-600 hover:text-slate-900"}`}
                    >
                      {e.code}
                    </button>
                  ))}
                </div>
                <div className="mt-4">
                  <span className="gp-label">Subjects</span>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {(opts?.subjects || []).map((s) => (
                      <Choice key={s._id} on={subjectIds.includes(String(s._id))} onClick={() => toggle(subjectIds, setSubjectIds, String(s._id))} className="min-w-[8rem]">
                        {s.name}
                      </Choice>
                    ))}
                    {opts && !opts.subjects.length && <p className="text-sm text-slate-500">No subjects for this exam.</p>}
                  </div>
                </div>
              </Card>

              <Card n="1b" title="Class" hint="Which year's chapters to use">
                <ClassChoices value={classLevel} onChange={setClassLevel} />
              </Card>
            </>
          )}

          {step === 2 &&
            (subjects.length ? (
              subjects.map((s, i) => (
                <ChapterStep
                  key={s._id}
                  n={subjects.length > 1 ? `2${String.fromCharCode(97 + i)}` : "2"}
                  title={subjects.length > 1 ? `${s.name} chapters` : "Chapters"}
                  chapters={chapters ? chaptersOf(s._id) : null}
                  classLevel={classLevel}
                  chapterIds={chapterIds}
                  onToggle={(id) => toggle(chapterIds, setChapterIds, id)}
                  onSetMany={(ids, on) => setChapterIds(on ? [...new Set([...chapterIds, ...ids])] : chapterIds.filter((x) => !ids.includes(x)))}
                />
              ))
            ) : (
              <p className="gp-card p-6 text-sm text-slate-500">Choose a subject in step 1 first.</p>
            ))}

          {step === 3 && (
            <ConceptStep
              n="3"
              picked={subjects.length > 1 ? picked.map((c) => ({ ...c, name: `${subjects.find((s) => String(s._id) === String(c.subjectId))?.name || ""} · ${c.name}` })) : picked}
              topicIds={topicIds}
              setTopicIds={setTopicIds}
              hint={topicIds.length ? `${topicIds.length} concepts chosen` : manual ? "Optional · limits what you browse" : "Optional · leave empty to use every concept"}
            />
          )}

          {step === 4 && (
            <>
              <ModeBar manual={manual} onChange={() => setModeOpen(true)} />
              {manual && (
                <section className="gp-card p-6 text-sm text-slate-600">
                  <p className="font-display text-lg font-extrabold text-slate-900">You'll hand-pick every question</p>
                  <p className="mt-1">After the last step you go straight to the question bank, filtered to your chapters and concepts. Add questions one by one.</p>
                </section>
              )}
              {!manual && (
                <>
                  <Card n="4a" title="How many questions" hint={`${total} in all`}>
                    <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                      <Choice on={countMode === "per_subject"} onClick={() => setCountMode("per_subject")} sub="Shared out between its chapters">
                        {subjects.length > 1 ? "Per subject" : "Total count"}
                      </Choice>
                      <Choice on={countMode === "per_chapter"} onClick={() => setCountMode("per_chapter")} sub="You set each chapter">
                        Per chapter
                      </Choice>
                    </div>
                    {countMode === "per_subject" ? (
                      <div className="mt-4 divide-y divide-[#f1e9d7] rounded-2xl border border-[#efe6d2] bg-white">
                        {subjects.map((s) => {
                          const real = realCount(examCode, s.name);
                          return (
                            <div key={s._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                              <span className="min-w-[7rem] flex-1 text-sm font-semibold text-slate-800">
                                {s.name}
                                <span className="block text-xs font-normal text-slate-500">{pickedOf(s._id).length} chapter{pickedOf(s._id).length === 1 ? "" : "s"}</span>
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                {[...new Set([10, 20, 30, ...(real ? [real] : [])])].map((n) => (
                                  <button key={n} type="button" onClick={() => setPerSubject({ ...perSubject, [s._id]: n })} className={pill(Number(perSubject[s._id]) === n)}>
                                    {n}
                                    {n === real ? ` · ${examCode}` : ""}
                                  </button>
                                ))}
                                {stepper(perSubject[s._id], (v) => setPerSubject({ ...perSubject, [s._id]: v }), `${s.name} questions`)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : !picked.length ? (
                      <p className="mt-4 rounded-xl bg-[#faf6ec] px-4 py-6 text-center text-sm text-slate-500">Tick chapters first.</p>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {subjects.map((s) => (
                          <div key={s._id} className="rounded-2xl border border-[#efe6d2] bg-white">
                            {subjects.length > 1 && <p className="border-b border-[#f1e9d7] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#b8862b]">{s.name} · {countFor(s)}</p>}
                            <div className="divide-y divide-[#f1e9d7]">
                              {pickedOf(s._id).map((c) => (
                                <div key={c._id} className="flex items-center gap-3 px-4 py-2.5">
                                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{c.name}</span>
                                  {stepper(perChapter[c._id], (v) => setPerChapter({ ...perChapter, [c._id]: v }), `Questions from ${c.name}`)}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card n="4b" title="Difficulty">
                    <div className="grid grid-cols-3 gap-3">
                      <Choice on={diffMode === "any"} onClick={() => setDiffMode("any")} sub="Whatever comes up">
                        Any
                      </Choice>
                      <Choice on={diffMode === "equal"} onClick={() => setDiffMode("equal")} sub="⅓ easy · ⅓ medium · ⅓ hard">
                        Equal
                      </Choice>
                      <Choice on={diffMode === "custom"} onClick={() => setDiffMode("custom")} sub="Set the percentages">
                        Custom %
                      </Choice>
                    </div>
                    {diffMode === "custom" && (
                      <div className="mt-5 space-y-4">
                        <div className="flex h-3 overflow-hidden rounded-full bg-[#f3ecdc]">
                          {LEVELS.map(([k, , bar]) => (
                            <div key={k} className={`${bar} transition-all`} style={{ width: `${Math.min(100, pct[k])}%` }} />
                          ))}
                        </div>
                        {LEVELS.map(([k, l, bar]) => (
                          <div key={k} className="flex items-center gap-3">
                            <span className={`h-2.5 w-2.5 rounded-full ${bar}`} />
                            <span className="w-16 text-sm font-semibold text-slate-800">{l}</span>
                            <span className="flex items-center gap-1.5">
                              <input type="number" min={0} max={100} value={pct[k]} onChange={(e) => setPct({ ...pct, [k]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} className="w-20 rounded-lg border border-[#e7dcc3] bg-white px-2 py-1.5 text-center font-semibold" aria-label={`${l} percent`} />
                              <span className="text-sm text-slate-500">%</span>
                            </span>
                            <span className="flex-1" />
                            <span className="w-28 text-right text-sm tabular-nums text-slate-500">≈ {Math.round((total * pct[k]) / 100)} questions</span>
                          </div>
                        ))}
                        <p className={`text-sm font-semibold ${pctSum === 100 ? "text-emerald-700" : "text-rose-700"}`}>
                          Total {pctSum}% {pctSum === 100 ? "✓" : "— must be 100%"}
                        </p>
                      </div>
                    )}
                  </Card>

                  <Card
                    n="4c"
                    title="Question types"
                    hint={`${formats.length ? `${formats.length} chosen` : "None chosen = every type"}${subjects.length > 1 ? " · counts are for each subject" : ""}${(opts?.formats || []).includes("numerical") ? "" : " · Multiple correct and numerical are for JEE only"}`}
                  >
                    <QuestionTypeCounts
                      options={opts?.formats || Object.keys(FORMAT_LABELS).filter((f) => !JEE_ONLY.includes(f))}
                      chosen={formats}
                      onChosen={setFormats}
                      counts={formatCounts}
                      onCounts={setFormatCounts}
                      total={smallest}
                      per={subjects.length > 1 ? "in each subject" : ""}
                    />
                  </Card>
                </>
              )}
            </>
          )}

          {step === 5 && (
            <>
              <PaperPreview rows={paperRows} />
              <Card n="5" title="Name & time" hint="Students see the test once you publish it">
                <label className="block">
                  <span className="gp-label">Title (optional)</span>
                  <input className={`${input} mt-1.5`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${examCode} ${subjects.length === 1 ? subjects[0].name + " " : ""}mock test`} maxLength={140} />
                </label>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <span className="gp-label">Time (minutes)</span>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <input type="number" min={1} max={360} className={`${input.replace("w-full ", "")} w-28 text-center font-display text-lg font-bold`} value={minutes === "" ? suggestedMinutes : minutes} onChange={(e) => setMinutes(e.target.value)} aria-label="Time in minutes" />
                      {[...new Set([suggestedMinutes, 60, 90, 180])].map((n) => (
                        <button key={n} type="button" onClick={() => setMinutes(n)} className={pill(time === n)}>
                          {n}
                          {n === suggestedMinutes && !manual ? " · 1 a question" : ""}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="gp-label">Attempts per student</span>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {[
                        [0, "Unlimited"],
                        [1, "1"],
                        [2, "2"],
                        [3, "3"],
                      ].map(([n, l]) => (
                        <button key={n} type="button" onClick={() => setMaxAttempts(n)} className={`rounded-xl border px-4 py-2 text-sm font-bold transition ${Number(maxAttempts) === n ? "border-[#17140f] bg-[#17140f] text-[#e5c372]" : "border-[#e7dcc3] bg-white text-slate-700 hover:border-[#c9a24a]"}`}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <label className="mt-4 block">
                  <span className="gp-label">Instructions (optional)</span>
                  <textarea className={`${input} mt-1.5 min-h-[84px]`} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g. Each correct answer gets 4 marks, each wrong answer loses 1." maxLength={2000} />
                </label>
              </Card>
            </>
          )}

          {/* Back / Proceed */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {step > 1 ? (
              <button type="button" onClick={() => goTo(step - 1)} className="text-sm font-semibold text-slate-600 hover:text-slate-900">
                ← Back to {STEPS[step - 2][0]}
              </button>
            ) : (
              <span />
            )}
            {step < 5 ? (
              <button type="button" onClick={() => goTo(step + 1)} className="gp-btn gp-btn-dark px-6 py-3.5 text-sm uppercase tracking-wide">
                Proceed to {STEPS[step][0]} (step {step + 1}) →
              </button>
            ) : (
              <button type="button" onClick={create} disabled={saving} className="gp-btn gp-btn-gold px-6 py-3.5 text-sm">
                {saving ? (
                  <>
                    <span className="gp-spinner" />
                    {manual ? "Saving…" : "Picking questions…"}
                  </>
                ) : manual ? (
                  "Save & choose questions →"
                ) : (
                  "Create & review →"
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {modeOpen && (
        <ModeModal
          label={`${subjects.map((s) => s.name).join(", ") || "Mock test"} · ${examCode}`}
          current={pickMode}
          onPick={(v) => {
            setPickMode(v);
            setModeAsked(true);
            setModeOpen(false);
          }}
          onClose={() => {
            setModeAsked(true);
            setModeOpen(false);
          }}
        />
      )}
    </AdminLayout>
  );
}
