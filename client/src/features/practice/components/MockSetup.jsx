import { useEffect, useMemo, useState } from "react";
import api, { getErrorMessage } from "../../../api/axios";
import DifficultyPicker, { mixValid } from "./DifficultyPicker";

// Mock test setup: full syllabus or chosen chapters, plus difficulty.
// Same look and steps as the Practice page.


const pillClass = (selected) =>
    `px-4 py-2 rounded-lg border text-sm font-medium ${selected ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-300 text-slate-700 hover:border-slate-400"}`;

const smallBtn = "text-xs font-semibold text-indigo-600 hover:underline";

const subjectKey = (name) => {
    const k = String(name || "").toLowerCase().replace(/[^a-z]/g, "");
    return k === "maths" || k === "math" ? "mathematics" : k;
};

function Tick({ checked, onChange, title }) {
    return (
        <label
            className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 cursor-pointer text-sm ${checked ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-300 text-slate-700 hover:border-slate-400"}`}
        >
            <input type="checkbox" checked={checked} onChange={onChange} className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-600" />
            <span className="min-w-0 font-medium">{title}</span>
        </label>
    );
}

// exam: { _id, code }, parts: [["Physics", 45], ...] from the paper pattern
export default function MockSetup({ exam, stream, parts, minutes, onBack, onContinue }) {
    const [scope, setScope] = useState("full"); // "full" | "chapters"
    const [subjects, setSubjects] = useState([]);
    const [subjectId, setSubjectId] = useState("");
    const [chaptersBySubject, setChaptersBySubject] = useState({}); // subjectId -> chapters | "loading"
    const [chapterIds, setChapterIds] = useState([]);
    const [classLevel, setClassLevel] = useState("both");
    const [difficulty, setDifficulty] = useState("any");
    const [mix, setMix] = useState({ easy: 40, medium: 40, hard: 20 });
    const [error, setError] = useState("");

    // Only the subjects that are in this exam's paper (KCET depends on the stream)
    const wanted = useMemo(() => parts.map(([name]) => subjectKey(name)), [parts]);

    useEffect(() => {
        api
            .get(`/exams/${exam._id}/subjects`)
            .then((res) => {
                const list = res.data.subjects
                    .filter((s) => wanted.includes(subjectKey(s.name)))
                    .sort((a, b) => wanted.indexOf(subjectKey(a.name)) - wanted.indexOf(subjectKey(b.name)));
                setSubjects(list);
                setSubjectId((cur) => (list.some((s) => s._id === cur) ? cur : list[0]?._id || ""));
            })
            .catch((err) => setError(getErrorMessage(err)));
    }, [exam._id, wanted]);

    // Load chapters of the open subject (once)
    useEffect(() => {
        if (scope !== "chapters" || !subjectId || chaptersBySubject[subjectId]) return;
        setChaptersBySubject((p) => ({ ...p, [subjectId]: "loading" }));
        api
            .get(`/subjects/${subjectId}/chapters`)
            .then((res) => setChaptersBySubject((p) => ({ ...p, [subjectId]: res.data.chapters })))
            .catch((err) => {
                setError(getErrorMessage(err));
                setChaptersBySubject((p) => ({ ...p, [subjectId]: [] }));
            });
    }, [scope, subjectId, chaptersBySubject]);

    const chaptersOf = (sid) => (Array.isArray(chaptersBySubject[sid]) ? chaptersBySubject[sid] : []);

    const toggleChapter = (id) => setChapterIds((p) => (p.includes(id) ? p.filter((c) => c !== id) : [...p, id]));
    const setManyChapters = (ids, on) =>
        setChapterIds((p) => (on ? [...new Set([...p, ...ids])] : p.filter((c) => !ids.includes(c))));

    // Chosen chapters per subject (for the tab badges and the summary)
    const allChapters = subjects.flatMap((s) => chaptersOf(s._id).map((c) => ({ ...c, subjectId: s._id })));
    const chosen = allChapters.filter((c) => chapterIds.includes(c._id) && (classLevel === "both" || String(c.classLevel || "") === classLevel));
    const countIn = (sid) => chosen.filter((c) => c.subjectId === sid).length;
    const subjectsUsed = subjects.filter((s) => countIn(s._id) > 0);

    const inClass = (c) => classLevel === "both" || String(c.classLevel || "") === classLevel;
    const chapters = chaptersOf(subjectId).filter(inClass);
    const classes = [...new Set(chapters.map((c) => String(c.classLevel || "")))].sort();

    const partCount = (name) => (parts.find(([n]) => subjectKey(n) === subjectKey(name)) || [null, 0])[1];
    const totalQs = parts.reduce((a, [, n]) => a + n, 0);
    const perQ = minutes / totalQs;
    const maxQs = scope === "full" ? totalQs : subjectsUsed.reduce((a, s) => a + partCount(s.name), 0);
    const estMinutes = Math.max(5, Math.round(perQ * maxQs));
    const canGo = (scope === "full" || chosen.length > 0) && mixValid(difficulty, mix);

    const go = () =>
        onContinue({
            scope,
            difficulty,
            mix: difficulty === "custom" ? mix : difficulty === "equal" ? { easy: 34, medium: 33, hard: 33 } : null,
            classLevel,
            chapterIds: scope === "full" ? [] : chapterIds.filter((id) => allChapters.some((c) => c._id === id && inClass(c))),
            topicIds: [],
            maxQuestions: maxQs,
            minutes: scope === "full" ? minutes : estMinutes,
        });

    return (
        <div>
            <button type="button" onClick={onBack} className="group inline-flex items-center gap-2.5 text-sm font-medium text-slate-600 hover:text-slate-900">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-slate-700 shadow-sm ring-1 ring-[#e7dcc3] transition group-hover:-translate-x-0.5 group-hover:bg-[#17140f] group-hover:text-[#e5c372]">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M15 18l-6-6 6-6" />
                    </svg>
                </span>
                All exams
            </button>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {exam.code}
                {exam.code === "KCET" ? ` (${stream})` : ""} mock test
            </h2>
            <p className="text-sm text-slate-500 mt-1">Choose what the test should cover.</p>

            {error && <div className="mt-4 rounded-lg bg-red-50 text-red-700 text-sm px-4 py-3">{error}</div>}

            <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-4">
            {/* 1. Syllabus */}
            <section className="gp-card p-5 md:p-6">
                <h3 className="font-semibold text-slate-900">1. Syllabus</h3>
                <div className="flex flex-wrap gap-2 mt-3">
                    <button type="button" onClick={() => setScope("full")} className={pillClass(scope === "full")}>
                        Full syllabus
                    </button>
                    <button type="button" onClick={() => setScope("chapters")} className={pillClass(scope === "chapters")}>
                        Choose chapters
                    </button>
                </div>
                <p className="text-xs text-slate-500 mt-3">
                    {scope === "full"
                        ? "Questions from every chapter, in the real exam pattern."
                        : "Pick chapters in one or more subjects. Subjects with no chapters picked are left out."}
                </p>
            </section>

            {/* 2. Class */}
            <section className="gp-card p-5 md:p-6">
                <h3 className="font-semibold text-slate-900">2. Class</h3>
                <div className="grid grid-cols-3 gap-2 mt-3">
                    {[
                    ["11", "1st PUC", "Class 11"],
                    ["12", "2nd PUC", "Class 12"],
                    ["both", "Both", "Class 11 + 12"],
                ].map(([v, l, sub]) => (
                    <button
                        key={v}
                        type="button"
                        onClick={() => setClassLevel(v)}
                        aria-pressed={classLevel === v}
                        className={`rounded-2xl border px-4 py-3 text-left transition ${classLevel === v ? "border-[#17140f] bg-[#17140f] text-white shadow-lg shadow-black/10" : "border-[#e7dcc3] bg-white text-slate-800 hover:border-[#c9a24a]"}`}
                    >
                        <span className="block text-sm font-bold">{l}</span>
                        <span className={`mt-0.5 block text-xs ${classLevel === v ? "text-[#e5c372]" : "text-slate-500"}`}>{sub}</span>
                    </button>
                ))}
                </div>
                <p className="text-xs text-slate-500 mt-3">
                    {classLevel === "both" ? "Questions from 1st and 2nd PUC chapters." : `Only ${classLevel === "11" ? "1st PUC" : "2nd PUC"} chapters.`}
                </p>
            </section>

            {/* 3. Chapters */}
            {scope === "chapters" && (
                <section className="gp-card p-5 md:p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-semibold text-slate-900">3. Chapters</h3>
                        <span className="text-xs text-slate-500">{chosen.length} selected</span>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-3">
                        {subjects.map((s) => (
                            <button key={s._id} type="button" onClick={() => setSubjectId(s._id)} className={pillClass(s._id === subjectId)}>
                                {s.name}
                                {countIn(s._id) > 0 && <span className="ml-1.5 text-xs">({countIn(s._id)})</span>}
                            </button>
                        ))}
                    </div>

                    {chaptersBySubject[subjectId] === "loading" || (subjectId && !chaptersBySubject[subjectId]) ? (
                        <p className="text-sm text-slate-500 mt-4">Loading chapters...</p>
                    ) : chapters.length === 0 ? (
                        <p className="text-sm text-slate-500 mt-4">No chapters added for this subject yet.</p>
                    ) : (
                        classes.map((cl) => {
                            const list = chapters.filter((c) => String(c.classLevel || "") === cl);
                            const ids = list.map((c) => c._id);
                            const allOn = ids.every((id) => chapterIds.includes(id));
                            return (
                                <div key={cl} className="mt-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-semibold text-slate-700">{cl ? `Class ${cl}` : "Chapters"}</p>
                                        <button type="button" className={smallBtn} onClick={() => setManyChapters(ids, !allOn)}>
                                            {allOn ? "Clear" : "Select all"}
                                        </button>
                                    </div>
                                    <div className="grid sm:grid-cols-2 gap-2 mt-2">
                                        {list.map((c) => (
                                            <Tick key={c._id} checked={chapterIds.includes(c._id)} onChange={() => toggleChapter(c._id)} title={c.name} />
                                        ))}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </section>
            )}

            {/* Difficulty */}
            <section className="gp-card p-5 md:p-6">
                <h3 className="font-semibold text-slate-900">{scope === "chapters" ? "4" : "3"}. Difficulty</h3>
                <div className="mt-3">
                    <DifficultyPicker value={difficulty} onChange={setDifficulty} mix={mix} onMixChange={setMix} total={maxQs} />
                </div>
            </section>

            </div>

            {/* Your test: sticks to the right on wide screens */}
            <aside className="lg:sticky lg:top-6">
                <div className="overflow-hidden rounded-2xl bg-[#17140f] text-white shadow-xl shadow-black/10 ring-1 ring-black/5">
                    <div className="border-b border-white/10 px-5 py-4">
                        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e5c372]">Your test</p>
                        <p className="mt-1 font-display text-lg font-bold">
                            {exam.code}
                            {exam.code === "KCET" ? ` (${stream})` : ""} mock test
                        </p>
                    </div>
                    <dl className="space-y-2.5 px-5 py-4 text-sm">
                        <div className="flex justify-between gap-3">
                            <dt className="text-white/60">Syllabus</dt>
                            <dd className="font-semibold">{scope === "full" ? "Full syllabus" : `${chosen.length} chapter${chosen.length === 1 ? "" : "s"}`}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt className="text-white/60">Class</dt>
                            <dd className="font-semibold">{classLevel === "both" ? "1st + 2nd PUC" : classLevel === "11" ? "1st PUC" : "2nd PUC"}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt className="text-white/60">Difficulty</dt>
                            <dd className="font-semibold capitalize">{difficulty === "equal" ? "Equal %" : difficulty === "custom" ? "Custom %" : difficulty}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt className="text-white/60">Questions</dt>
                            <dd className="font-semibold">{scope === "full" ? totalQs : chosen.length ? `up to ${maxQs}` : "—"}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt className="text-white/60">Time</dt>
                            <dd className="font-semibold">{scope === "full" ? `${minutes} min` : chosen.length ? `about ${estMinutes} min` : "—"}</dd>
                        </div>
                    </dl>
                    <div className="border-t border-white/10 bg-white/[0.03] px-5 py-4 text-xs leading-relaxed text-white/70 [&_b]:text-white [&_li]:text-white/80">
                        {scope === "full" ? (
                    <p>
                        <b>{totalQs} questions</b> in <b>{minutes} minutes</b>, real {exam.code} pattern.
                    </p>
                ) : chosen.length === 0 ? (
                    <p className="text-white/60">Pick at least one chapter.</p>
                ) : (
                    <>
                        <p>
                            Up to <b>{maxQs} questions</b> in about <b>{estMinutes} minutes</b>:
                        </p>
                        <ul className="mt-2 space-y-1">
                            {subjectsUsed.map((s) => (
                                <li key={s._id} className="flex justify-between">
                                    <span>
                                        {s.name} · {countIn(s._id)} chapter{countIn(s._id) > 1 ? "s" : ""}
                                    </span>
                                    <span className="font-medium">up to {partCount(s.name)} Qs</span>
                                </li>
                            ))}
                        </ul>
                        <p className="text-xs text-white/60 mt-2">If the chosen chapters have fewer questions, you get all of them and the time is shortened to match.</p>
                    </>
                )}
                {["easy", "medium", "hard"].includes(difficulty) && <p className="mt-1 text-xs text-white/60">Only {difficulty} questions.</p>}
                {(difficulty === "equal" || difficulty === "custom") && mixValid(difficulty, mix) && (
                    <p className="mt-1 text-xs text-white/60">
                        {difficulty === "equal" ? "34% easy · 33% medium · 33% hard" : `${mix.easy}% easy · ${mix.medium}% medium · ${mix.hard}% hard`}
                    </p>
                )}
                    </div>
                    <div className="px-5 pb-5">
                        <button type="button" onClick={go} disabled={!canGo} className="gp-gold-btn w-full py-3 text-sm disabled:opacity-50">
                            Continue →
                        </button>
                    </div>
                </div>
            </aside>
            </div>
        </div>
    );
}
