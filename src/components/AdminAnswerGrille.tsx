"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { ClipboardPaste, Trash2, X, Plus, Ban, Layers } from "lucide-react";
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
  label = "Clé de Correction des Questions",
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

  useEffect(() => {
    setRangeEnd(String(numQuestions));
  }, [numQuestions]);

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

  // Keyboard navigation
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
    <div className="w-full bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 sm:p-5 backdrop-blur-md shadow-xl space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div>
          <h4 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
            <span>{label}</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
              {answeredCount}/{activeTotal} définies
            </span>
            {removedQuestions.length > 0 && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/20">
                {removedQuestions.length} annulée
                {removedQuestions.length > 1 ? "s" : ""}
              </span>
            )}
          </h4>
          <p className="text-xs text-zinc-400 mt-0.5">
            Cliquez sur les lettres, ajoutez une alternative (+ OU), annulez une
            question ou collez le corrigé complet.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPasteOpen(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-500/20 transition cursor-pointer">
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Coller le Corrigé (Saisie Rapide)</span>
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
                }
              }}
              className="flex items-center gap-1 px-2.5 py-2 sm:py-1.5 rounded-xl text-xs text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition">
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Effacer</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="w-full bg-zinc-800 h-1 rounded-full overflow-hidden">
        <div
          className="bg-blue-500 h-full rounded-full transition-all duration-300"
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
      <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <p className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-400" />
            <span>Sections / Plages (calcul indépendant par section)</span>
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESET_GROUP_NAMES.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRangeGroup(preset)}
                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold transition ${
                  rangeGroup === preset
                    ? "bg-blue-600 text-white"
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
            className="p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-white text-xs"
          />
          <input
            aria-label="Fin de plage"
            type="number"
            min="1"
            max={numQuestions}
            value={rangeEnd}
            onChange={(event) => setRangeEnd(event.target.value)}
            placeholder="À Q"
            className="p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-white text-xs"
          />
          <input
            aria-label="Nom du groupe"
            value={rangeGroup}
            onChange={(event) => setRangeGroup(event.target.value)}
            placeholder="Ex: Théorie, Clinique..."
            className="p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-white text-xs"
          />
          <button
            type="button"
            onClick={applyRangeGroup}
            className="rounded-lg bg-blue-600 px-2 py-2 text-xs font-semibold text-white hover:bg-blue-500">
            Appliquer
          </button>
        </div>

        {groupSummaries.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {groupSummaries.map((g) => (
              <span
                key={g.name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-xs text-blue-300 font-semibold">
                <span>
                  {g.name} (Q{g.min}–Q{g.max})
                </span>
                <button
                  type="button"
                  onClick={() => removeGroup(g.name)}
                  aria-label={`Supprimer ${g.name}`}
                  className="text-blue-400 hover:text-white">
                  <X className="w-3 h-3" />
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
              className={`flex flex-col gap-2 p-3 rounded-xl border transition-all cursor-pointer ${
                isRemoved
                  ? "bg-rose-950/30 border-rose-800/60"
                  : isActive
                  ? "bg-zinc-800 border-blue-500/80 shadow ring-1 ring-blue-500/30"
                  : isAnswered
                  ? "bg-zinc-950/70 border-zinc-800"
                  : "bg-zinc-950/30 border-zinc-800/50 opacity-85 hover:opacity-100"
              }`}>
              {/* Card Header Row */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`text-xs font-mono font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                      isRemoved
                        ? "bg-rose-900 text-rose-200 line-through"
                        : isActive
                        ? "bg-blue-500 text-white"
                        : isAnswered
                        ? "bg-zinc-800 text-zinc-200"
                        : "bg-zinc-900 text-zinc-500"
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
                      className="max-w-24 bg-zinc-900 border border-zinc-700 rounded-md px-1 py-0.5 text-[10px] text-zinc-300 truncate">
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
                      className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 text-[10px] font-bold transition touch-manipulation">
                      <Plus className="w-3 h-3" />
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
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition touch-manipulation ${
                        isRemoved
                          ? "bg-rose-600 text-white border-rose-500"
                          : "bg-zinc-800/80 text-zinc-400 hover:text-rose-300 border-zinc-700"
                      }`}>
                      <Ban className="w-3 h-3" />
                      <span>{isRemoved ? "Annulée" : "Annuler"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Bubbles or Annulée Label */}
              {isRemoved ? (
                <div className="py-1.5 px-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-center text-[11px] font-semibold text-rose-300">
                  Question annulée (hors calcul)
                </div>
              ) : (
                <div className="space-y-1.5">
                  {currentSets.map((set, setIndex) => (
                    <div
                      key={setIndex}
                      className="flex items-center justify-between gap-1">
                      {currentSets.length > 1 && (
                        <span className="w-7 text-[10px] font-bold text-amber-400 shrink-0">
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
                              className={`flex-1 max-w-[38px] h-8 sm:h-7 rounded-lg text-xs font-bold transition flex items-center justify-center select-none active:scale-90 touch-manipulation cursor-pointer ${
                                isChecked
                                  ? "bg-blue-600 text-white ring-1 ring-blue-400"
                                  : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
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
                          className="p-1 text-zinc-500 hover:text-rose-400">
                          <X className="w-3.5 h-3.5" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardPaste className="w-5 h-5 text-blue-400" />
                <h4 className="font-bold text-white text-base">
                  Coller la Clé Officielle
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsPasteOpen(false)}
                className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Utilisez <code className="text-zinc-200">ou</code> pour les
              alternatives et <code className="text-zinc-200">X</code> pour les
              questions annulées (ex:{" "}
              <code className="text-zinc-200">1: A ou B, 2: AC, 56: X</code>).
            </p>

            <textarea
              rows={7}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"1: A ou B\n2: AC\n3: D, E\n56: X"}
              className="w-full p-3 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />

            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-400 font-medium">
                {detectedCount > 0
                  ? `✓ ${pasteAnswerCount} réponse(s)${
                      pasteAltCount > 0 ? ` (${pasteAltCount} avec « ou »)` : ""
                    }${
                      pasteRemovedCount > 0
                        ? ` · ${pasteRemovedCount} annulée(s) (X)`
                        : ""
                    }`
                  : "En attente de texte..."}
              </span>
              <button
                type="button"
                onClick={() => setPasteText("")}
                className="text-zinc-400 hover:text-zinc-200 underline">
                Effacer
              </button>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsPasteOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition">
                Annuler
              </button>
              <button
                type="button"
                disabled={detectedCount === 0}
                onClick={handleApplyPaste}
                className="px-5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition disabled:opacity-50 cursor-pointer">
                Appliquer à la grille ({detectedCount})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
