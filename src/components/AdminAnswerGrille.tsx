"use client";

import { useState, useEffect, useCallback } from "react";
import { ClipboardPaste, Trash2, X, Plus, Minus } from "lucide-react";
import { parseAnswersText } from "@/lib/qcm-parser";

type AnswerValue = string | string[] | string[][];
type AnswerMap = Record<number, AnswerValue>;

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

function getAnswerSets(value: AnswerValue | undefined): string[][] {
  if (typeof value === "string") {
    return value.split("|").map((set) =>
      set.split(",").map((answer) => answer.trim().toUpperCase()).filter(Boolean)
    );
  }
  if (!Array.isArray(value) || value.length === 0) return [[]];
  if (Array.isArray(value[0])) {
    return (value as string[][]).map((set) =>
      set.map((answer) => answer.trim().toUpperCase())
    );
  }
  return [(value as string[]).map((answer) => answer.trim().toUpperCase())];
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
  const groupNames = Array.from(new Set(Object.values(questionGroups).filter(Boolean)));

  const toggleLetter = useCallback(
    (qNum: number, setIndex: number, letter: string) => {
      const sets = getAnswerSets(answers[qNum]);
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

  const parsedPaste = parseAnswersText(pasteText, numQuestions);
  const detectedCount = Object.keys(parsedPaste).length;

  const handleApplyPaste = () => {
    onChange({
      ...answers,
      ...Object.fromEntries(
        Object.entries(parsedPaste).map(([question, answerSet]) => [
          question,
          [answerSet],
        ])
      ),
    });
    setIsPasteOpen(false);
    setPasteText("");
  };

  const answeredCount = Object.keys(answers).filter(
    (key) => getAnswerSets(answers[Number(key)]).some((set) => set.length > 0)
  ).length;

  const applyRangeGroup = () => {
    const start = Number(rangeStart);
    const end = Number(rangeEnd);
    const name = rangeGroup.trim();
    if (!name || !Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || end > numQuestions) {
      return;
    }
    const updated = { ...questionGroups };
    for (let question = start; question <= end; question++) {
      updated[question] = name;
    }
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
    onChange({ ...answers, [qNum]: [...getAnswerSets(answers[qNum]), []] });
  };

  const removeAlternative = (qNum: number, setIndex: number) => {
    const sets = getAnswerSets(answers[qNum]);
    sets.splice(setIndex, 1);
    onChange({ ...answers, [qNum]: sets });
  };

  return (
    <div className="w-full bg-zinc-900/90 border border-zinc-800 rounded-2xl p-5 backdrop-blur-md shadow-xl space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div>
          <h4 className="text-base font-bold text-white flex items-center gap-2">
            <span>{label}</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
              {answeredCount}/{numQuestions} définies · {removedQuestions.length} retirées
            </span>
          </h4>
          <p className="text-xs text-zinc-400 mt-0.5">
            Cliquez sur les lettres pour cocher les réponses justes, ou collez le corrigé complet.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPasteOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-500/20 transition cursor-pointer">
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Coller le Corrigé (Saisie Rapide)</span>
          </button>

          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => {
                if (confirm("Effacer toutes les réponses définies pour ce contrôle ?")) {
                  onChange({});
                }
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Effacer</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="w-full bg-zinc-800 h-1 rounded-full overflow-hidden">
        <div
          className="bg-blue-500 h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.round((answeredCount / (numQuestions || 1)) * 100)}%` }}
        />
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 space-y-3">
        <p className="text-xs font-semibold text-zinc-200">Plages et groupes de questions</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input aria-label="Début de plage" type="number" min="1" max={numQuestions} value={rangeStart} onChange={(event) => setRangeStart(event.target.value)} className="p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-white text-xs" />
          <input aria-label="Fin de plage" type="number" min="1" max={numQuestions} value={rangeEnd} onChange={(event) => setRangeEnd(event.target.value)} className="p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-white text-xs" />
          <input aria-label="Nom du groupe" value={rangeGroup} onChange={(event) => setRangeGroup(event.target.value)} placeholder="Théorie, clinique..." className="p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-white text-xs" />
          <button type="button" onClick={applyRangeGroup} className="rounded-lg bg-blue-600 px-2 py-2 text-xs font-semibold text-white hover:bg-blue-500">Appliquer</button>
        </div>
        <p className="text-[11px] text-zinc-500">Appliquez un groupe à une plage, puis modifiez l’affectation question par question si besoin.</p>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
        {Array.from({ length: numQuestions }, (_, i) => {
          const qNum = i + 1;
          const currentSets = getAnswerSets(answers[qNum]);
          const isAnswered = currentSets.some((set) => set.length > 0);
          const isActive = activeQuestion === qNum;

          return (
            <div
              key={qNum}
              onClick={() => setActiveQuestion(qNum)}
              className={`flex items-center justify-between p-2 px-3 rounded-xl border transition-all cursor-pointer ${
                isActive
                  ? "bg-zinc-800 border-blue-500/80 shadow ring-1 ring-blue-500/30"
                  : isAnswered
                  ? "bg-zinc-950/70 border-zinc-800"
                  : "bg-zinc-950/30 border-zinc-800/50 opacity-70 hover:opacity-100"
              }`}>
              <span
                className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${
                  isActive
                    ? "bg-blue-500 text-white"
                    : isAnswered
                    ? "bg-zinc-800 text-zinc-200"
                    : "bg-zinc-900 text-zinc-500"
                }`}>
                Q{qNum < 10 ? `0${qNum}` : qNum}
              </span>

              <div className="ml-auto space-y-1">
                {currentSets.map((set, setIndex) => (
                  <div key={setIndex} className="flex items-center gap-1">
                    {currentSets.length > 1 && <span className="w-8 text-[9px] text-amber-400">{setIndex ? "OU" : "Réponse"}</span>}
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
                          className={`w-7 h-8 rounded-lg text-[11px] font-bold transition flex items-center justify-center ${
                            isChecked ? "bg-blue-600 text-white ring-1 ring-blue-400" : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                          }`}>
                          {letter}
                        </button>
                      );
                    })}
                    {currentSets.length > 1 && (
                      <button type="button" aria-label="Supprimer cette alternative" onClick={(event) => { event.stopPropagation(); removeAlternative(qNum, setIndex); }} className="text-zinc-500 hover:text-rose-400"><Minus className="w-3 h-3" /></button>
                    )}
                  </div>
                ))}
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={(event) => { event.stopPropagation(); addAlternative(qNum); }} className="flex items-center gap-1 text-[10px] text-amber-400 hover:text-amber-300"><Plus className="w-3 h-3" />Alternative</button>
                  {onRemovedQuestionsChange && (
                    <label className="flex items-center gap-1 text-[10px] text-rose-300">
                      <input type="checkbox" checked={removedQuestions.includes(qNum)} onChange={() => toggleRemoved(qNum)} />
                      Retirée
                    </label>
                  )}
                  {onQuestionGroupsChange && (
                    <select aria-label={`Groupe de la question ${qNum}`} value={questionGroups[qNum] || ""} onChange={(event) => setQuestionGroup(qNum, event.target.value)} className="max-w-24 bg-zinc-900 border border-zinc-700 rounded px-1 py-0.5 text-[10px] text-zinc-300">
                      <option value="">Sans groupe</option>
                      {groupNames.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  )}
                </div>
              </div>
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
                <h4 className="font-bold text-white text-base">Coller la Clé Officielle</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsPasteOpen(false)}
                className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Collez le texte du corrigé (ex: <code className="text-zinc-200">1: A,B, 2: C, 3: D...</code> ou <code className="text-zinc-200">AB, C, D...</code>). Le système extrait automatiquement les bonnes réponses.
            </p>

            <textarea
              rows={7}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="1: AC&#10;2: B&#10;3: D, E&#10;4: A"
              className="w-full p-3 bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />

            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-400 font-medium">
                {detectedCount > 0 ? `✓ ${detectedCount} réponses détectées` : "En attente de texte..."}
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
