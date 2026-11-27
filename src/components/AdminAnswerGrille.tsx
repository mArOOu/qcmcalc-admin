"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  ClipboardPaste,
  Trash2,
  X,
  Plus,
  Ban,
  Layers,
  CheckCircle2,
} from "lucide-react";
import {
  parseAnswerKeyText,
  getAnswerSets,
  type AnswerMap,
  type AnswerValue,
} from "@/lib/qcm-parser";

interface AdminAnswerGrilleProps {
  numQuestions: number;
  answers: AnswerMap;
  onChange: (answers: AnswerMap) => void;
  label?: string;
  removedQuestions?: number[];
  onRemovedQuestionsChange?: (questions: number[]) => void;
  questionGroups?: Record<number, string>;
  onQuestionGroupsChange?: (groups: Record<number, string>) => void;
}

const LETTERS = ["A", "B", "C", "D", "E"];
const PRESET_GROUP_NAMES = ["Théorie", "Clinique", "Pratique"];

function getEditableSets(value: AnswerValue | undefined): string[][] {
  if (!value) return [[]];
  if (Array.isArray(value) && value.length > 0 && Array.isArray(value[0])) {
    return (value as string[][]).map((set) =>
      set.map((answer) => String(answer).trim().toUpperCase())
    );
  }
  const normalized = getAnswerSets(value);
  return normalized.length > 0 ? normalized : [[]];
}

export default function AdminAnswerGrille({
  numQuestions,
  answers,
  onChange,
  label = "Clé de correction",
  removedQuestions = [],
  onRemovedQuestionsChange,
  questionGroups = {},
  onQuestionGroupsChange,
}: AdminAnswerGrilleProps) {
  const [activeQuestion, setActiveQuestion] = useState<number>(1);
  const [isPasteOpen, setIsPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [rangeStart, setRangeStart] = useState("1");
  const [rangeEnd, setRangeEnd] = useState(String(numQuestions));
  const [rangeGroup, setRangeGroup] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setRangeEnd(String(numQuestions));
  }, [numQuestions]);

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 2600);
    return () => clearTimeout(t);
  }, [feedback]);

  const removedSet = useMemo(
    () => new Set(removedQuestions),
    [removedQuestions]
  );

  const groupNames = useMemo(
    () =>
      Array.from(
        new Set(Object.values(questionGroups).filter((v) => Boolean(v?.trim())))
      ),
    [questionGroups]
  );

  const groupSummaries = useMemo(() => {
    const map = new Map<string, number[]>();
    for (let q = 1; q <= numQuestions; q++) {
      const name = questionGroups[q]?.trim();
      if (!name) continue;
      const arr = map.get(name) || [];
      arr.push(q);
      map.set(name, arr);
    }
    return Array.from(map.entries()).map(([name, qs]) => ({
      name,
      min: qs[0],
      max: qs[qs.length - 1],
    }));
  }, [numQuestions, questionGroups]);

  const toggleLetter = useCallback(
    (qNum: number, setIndex: number, letter: string) => {
      const sets = getEditableSets(answers[qNum]).map((s) => [...s]);
      const current = sets[setIndex] || [];
      sets[setIndex] = current.includes(letter)
        ? current.filter((item) => item !== letter)
        : [...current, letter].sort();
      onChange({
        ...answers,
        [qNum]: sets,
      });
    },
    [answers, onChange]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      ) {
        return;
      }

      const key = e.key.toUpperCase();
      if (LETTERS.includes(key)) {
        e.preventDefault();
        toggleLetter(activeQuestion, 0, key);
        return;
      }

      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        setActiveQuestion((prev) => (prev < numQuestions ? prev + 1 : prev));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveQuestion((prev) => (prev > 1 ? prev - 1 : prev));
      } else if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        onChange({
          ...answers,
          [activeQuestion]: [],
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeQuestion, answers, numQuestions, onChange, toggleLetter]);

  const parsedPaste = parseAnswerKeyText(pasteText, numQuestions);
  const pasteAnswerCount = Object.keys(parsedPaste.answers).length;
  const pasteAltCount = Object.keys(parsedPaste.alternatives).length;
  const pasteRemovedCount = parsedPaste.removedQuestions.length;
  const detectedCount = pasteAnswerCount + pasteRemovedCount;

  const handleApplyPaste = () => {
    const nextAnswers: AnswerMap = { ...answers };
    Object.entries(parsedPaste.answers).forEach(([q, baseSet]) => {
      const qNum = Number(q);
      const alts = parsedPaste.alternatives[qNum] || [];
      nextAnswers[qNum] = alts.length > 0 ? [baseSet, ...alts] : [baseSet];
    });
    parsedPaste.removedQuestions.forEach((q) => {
      delete nextAnswers[q];
    });
    onChange(nextAnswers);

    if (onRemovedQuestionsChange) {
      const nextRemoved = new Set(removedQuestions);
      Object.keys(parsedPaste.answers).forEach((q) =>
        nextRemoved.delete(Number(q))
      );
      parsedPaste.removedQuestions.forEach((q) => nextRemoved.add(q));
      onRemovedQuestionsChange(Array.from(nextRemoved).sort((a, b) => a - b));
    }

    setFeedback(`${detectedCount} question(s) appliquée(s) depuis le texte`);
    setIsPasteOpen(false);
    setPasteText("");
  };

  const activeTotal = Math.max(0, numQuestions - removedSet.size);
  const answeredCount = Array.from({ length: numQuestions }, (_, i) => i + 1)
    .filter((q) => !removedSet.has(q))
    .filter((q) => getAnswerSets(answers[q]).length > 0).length;

  const applyRangeGroup = () => {
    const start = Number(rangeStart);
    const end = Number(rangeEnd);
    const name = rangeGroup.trim();
    if (
      !name ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 1 ||
      end < start ||
      end > numQuestions
    ) {
      return;
    }
    const updated = { ...questionGroups };
    for (let question = start; question <= end; question++) {
      updated[question] = name;
    }
    onQuestionGroupsChange?.(updated);
    setRangeGroup("");
    setFeedback(`Section « ${name} » appliquée à Q${start}–Q${end}`);
  };

  const removeGroup = (groupName: string) => {
    const updated: Record<number, string> = {};
    Object.entries(questionGroups).forEach(([q, name]) => {
      if (name !== groupName) updated[Number(q)] = name;
    });
    onQuestionGroupsChange?.(updated);
  };

  const toggleRemoved = (qNum: number) => {
    const updated = removedQuestions.includes(qNum)
      ? removedQuestions.filter((question) => question !== qNum)
      : [...removedQuestions, qNum].sort((a, b) => a - b);
    onRemovedQuestionsChange?.(updated);
  };

  const setQuestionGroup = (qNum: number, groupName: string) => {
    const updated = { ...questionGroups };
    if (groupName) updated[qNum] = groupName;
    else delete updated[qNum];
    onQuestionGroupsChange?.(updated);
  };

  const addAlternative = (qNum: number) => {
    const currentSets = getEditableSets(answers[qNum]);
    onChange({ ...answers, [qNum]: [...currentSets, []] });
  };

  const removeAlternative = (qNum: number, setIndex: number) => {
    const sets = [...getEditableSets(answers[qNum])];
    sets.splice(setIndex, 1);
    onChange({ ...answers, [qNum]: sets.length > 0 ? sets : [[]] });
  };

  return (
    <div className="w-full bg-zinc-900/90 border border-zinc-800 rounded-[24px] p-4 sm:p-6 shadow-xl space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-base sm:text-lg font-bold text-zinc-50 text-balance">
            {label}
          </h4>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            <span className="font-semibold text-zinc-200">{answeredCount}</span>
            /{activeTotal} définies
            {removedQuestions.length > 0
              ? ` · ${removedQuestions.length} annulée${
                  removedQuestions.length > 1 ? "s" : ""
                }`
              : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPasteOpen(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-[8px] text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 transition-colors duration-150 cursor-pointer">
            <ClipboardPaste className="w-4 h-4 text-teal-400" strokeWidth={1.75} />
            <span>Saisie rapide</span>
          </button>

          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => {
                if (
                  confirm(
                    "Effacer toutes les réponses définies pour ce contrôle ?"
                  )
                ) {
                  onChange({});
                  setFeedback("Grille vidée");
                }
              }}
              className="flex items-center gap-1 px-2.5 py-2 sm:py-1.5 rounded-[8px] text-xs text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 border border-zinc-800 transition-colors duration-150 cursor-pointer">
              <Trash2 className="w-4 h-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Vider</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-[8px] bg-teal-500/10 border border-teal-500/25 text-xs font-semibold text-teal-300 animate-in fade-in duration-150">
          <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{feedback}</span>
        </div>
      )}

      {/* Progress */}
      <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
        <div
          className="bg-teal-500 h-full rounded-full transition-all duration-300"
          style={{
            width: `${
              activeTotal > 0
                ? Math.round((answeredCount / activeTotal) * 100)
                : 0
            }%`,
          }}
        />
      </div>

      {/* Plages & Sections Box */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <p className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-teal-400" strokeWidth={1.75} />
            <span>Sections / Plages (notation indépendante)</span>
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESET_GROUP_NAMES.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRangeGroup(preset)}
                className={`px-2.5 py-1 rounded-[8px] text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                  rangeGroup === preset
                    ? "bg-teal-500 text-zinc-950"
                    : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                }`}>
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input
            aria-label="Début de plage"
            type="number"
            min="1"
            max={numQuestions}
            value={rangeStart}
            onChange={(event) => setRangeStart(event.target.value)}
            placeholder="De Q"
            className="p-2 bg-zinc-900 border border-zinc-700 rounded-[8px] text-zinc-100 text-xs tabular-nums"
          />
          <input
            aria-label="Fin de plage"
            type="number"
            min="1"
            max={numQuestions}
            value={rangeEnd}
            onChange={(event) => setRangeEnd(event.target.value)}
            placeholder="À Q"
            className="p-2 bg-zinc-900 border border-zinc-700 rounded-[8px] text-zinc-100 text-xs tabular-nums"
          />
          <input
            aria-label="Nom du groupe"
            value={rangeGroup}
            onChange={(event) => setRangeGroup(event.target.value)}
            placeholder="Ex: Théorie, Clinique"
            className="p-2 bg-zinc-900 border border-zinc-700 rounded-[8px] text-zinc-100 text-xs"
          />
          <button
            type="button"
            onClick={applyRangeGroup}
            className="rounded-[8px] bg-teal-500 px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-teal-400 transition-colors duration-150 cursor-pointer">
            Appliquer
          </button>
        </div>

        {groupSummaries.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {groupSummaries.map((g) => (
              <span
                key={g.name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/10 border border-teal-500/25 text-xs text-teal-300 font-semibold tabular-nums">
                <span>
                  {g.name} (Q{g.min}–Q{g.max})
                </span>
                <button
                  type="button"
                  onClick={() => removeGroup(g.name)}
                  aria-label={`Supprimer ${g.name}`}
                  className="text-teal-300 hover:text-white">
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
        {Array.from({ length: numQuestions }, (_, i) => {
          const qNum = i + 1;
          const currentSets = getEditableSets(answers[qNum]);
          const isAnswered = currentSets.some((set) => set.length > 0);
          const isActive = activeQuestion === qNum;
          const isRemoved = removedSet.has(qNum);

          return (
            <div
              key={qNum}
              onClick={() => setActiveQuestion(qNum)}
              className={`flex flex-col gap-2.5 p-3 rounded-2xl border transition-colors duration-150 cursor-pointer ${
                isRemoved
                  ? "bg-rose-950/30 border-rose-800/60"
                  : isActive
                  ? "bg-zinc-800/90 border-teal-500"
                  : isAnswered
                  ? "bg-zinc-950/80 border-zinc-800"
                  : "bg-zinc-950/40 border-zinc-800/80 hover:border-zinc-700"
              }`}>
              {/* Card Header Row */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-[8px] shrink-0 ${
                      isRemoved
                        ? "bg-rose-900 text-rose-200 line-through"
                        : isActive
                        ? "bg-teal-500 text-zinc-950"
                        : isAnswered
                        ? "bg-zinc-800 text-zinc-100"
                        : "bg-zinc-900 text-zinc-400"
                    }`}>
                    Q{qNum < 10 ? `0${qNum}` : qNum}
                  </span>

                  {onQuestionGroupsChange && groupNames.length > 0 && (
                    <select
                      aria-label={`Groupe de la question ${qNum}`}
                      value={questionGroups[qNum] || ""}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(event) =>
                        setQuestionGroup(qNum, event.target.value)
                      }
                      className="max-w-24 bg-zinc-900 border border-zinc-700 rounded-[6px] px-1.5 py-0.5 text-[11px] text-zinc-200 truncate">
                      <option value="">Sans section</option>
                      {groupNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!isRemoved && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setActiveQuestion(qNum);
                        addAlternative(qNum);
                      }}
                      className="flex items-center gap-0.5 px-2 py-1 rounded-[8px] bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 border border-amber-500/25 text-[11px] font-semibold transition-colors duration-150 touch-manipulation">
                      <Plus className="w-3 h-3" strokeWidth={1.75} />
                      <span>OU</span>
                    </button>
                  )}

                  {onRemovedQuestionsChange && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleRemoved(qNum);
                      }}
                      className={`flex items-center gap-1 px-2 py-1 rounded-[8px] text-[11px] font-semibold border transition-colors duration-150 touch-manipulation ${
                        isRemoved
                          ? "bg-rose-600 text-white border-rose-500"
                          : "bg-zinc-800 text-zinc-300 hover:text-rose-300 border-zinc-700"
                      }`}>
                      <Ban className="w-3 h-3" strokeWidth={1.75} />
                      <span>{isRemoved ? "Annulée" : "Annuler"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Bubbles or Annulée Label */}
              {isRemoved ? (
                <div className="py-1.5 px-2.5 rounded-[8px] bg-rose-500/10 border border-rose-500/20 text-center text-xs font-medium text-rose-300">
                  Question annulée (hors calcul)
                </div>
              ) : (
                <div className="space-y-1.5">
                  {currentSets.map((set, setIndex) => (
                    <div
                      key={setIndex}
                      className="flex items-center justify-between gap-1">
                      {currentSets.length > 1 && (
                        <span className="w-7 text-[11px] font-semibold text-amber-300 shrink-0">
                          {setIndex === 0 ? "Clé" : "OU"}
                        </span>
                      )}
                      <div className="flex items-center gap-1 flex-1 justify-end">
                        {LETTERS.map((letter) => {
                          const isChecked = set.includes(letter);
                          return (
                            <button
                              key={letter}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveQuestion(qNum);
                                toggleLetter(qNum, setIndex, letter);
                              }}
                              className={`flex-1 max-w-[38px] h-8 sm:h-8 rounded-[8px] text-xs font-bold transition-colors duration-150 flex items-center justify-center select-none touch-manipulation cursor-pointer ${
                                isChecked
                                  ? "bg-teal-500 text-zinc-950"
                                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                              }`}>
                              {letter}
                            </button>
                          );
                        })}
                      </div>
                      {setIndex > 0 && (
                        <button
                          type="button"
                          aria-label="Supprimer cette alternative"
                          onClick={(event) => {
                            event.stopPropagation();
                            removeAlternative(qNum, setIndex);
                          }}
                          className="p-1 text-zinc-400 hover:text-rose-400">
                          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Saisie Rapide Modal */}
      {isPasteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full sm:max-w-lg bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-[24px] sm:rounded-[24px] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardPaste
                  className="w-5 h-5 text-teal-400"
                  strokeWidth={1.75}
                />
                <h4 className="font-bold text-zinc-50 text-base">
                  Coller la clé officielle
                </h4>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setIsPasteOpen(false)}
                className="text-zinc-400 hover:text-zinc-50 p-1">
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Utilisez <code className="text-zinc-200 font-mono">ou</code> pour
              les alternatives et{" "}
              <code className="text-zinc-200 font-mono">X</code> pour les
              questions annulées (ex:{" "}
              <code className="text-zinc-200 font-mono">
                1: A ou B, 2: AC, 56: X
              </code>
              ).
            </p>

            <textarea
              rows={7}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"1: A ou B\n2: AC\n3: D, E\n56: X"}
              className="w-full p-3 bg-zinc-950 border border-zinc-800 rounded-[12px] text-zinc-50 placeholder-zinc-500 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />

            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-emerald-400 font-semibold">
                {detectedCount > 0
                  ? `${pasteAnswerCount} réponse(s)${
                      pasteAltCount > 0 ? ` (${pasteAltCount} avec « ou »)` : ""
                    }${
                      pasteRemovedCount > 0
                        ? ` · ${pasteRemovedCount} annulée(s) (X)`
                        : ""
                    }`
                  : "En attente de texte..."}
              </span>
              {pasteText && (
                <button
                  type="button"
                  onClick={() => setPasteText("")}
                  className="text-zinc-400 hover:text-zinc-100 underline">
                  Effacer
                </button>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsPasteOpen(false)}
                className="px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:text-zinc-50 rounded-[8px] hover:bg-zinc-800 transition-colors duration-150 cursor-pointer">
                Annuler
              </button>
              <button
                type="button"
                disabled={detectedCount === 0}
                onClick={handleApplyPaste}
                className="px-5 py-2.5 text-xs font-bold rounded-[8px] bg-teal-500 hover:bg-teal-400 text-zinc-950 transition-colors duration-150 disabled:opacity-50 cursor-pointer tabular-nums">
                Appliquer ({detectedCount})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
