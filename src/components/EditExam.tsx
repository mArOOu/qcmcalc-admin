"use client";

import { useState, useEffect, useMemo } from "react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase-client";
import AdminAnswerGrille from "./AdminAnswerGrille";
import {
  serializeAnswersForFirestore,
  type AnswerMap,
} from "@/lib/qcm-parser";
import { v4 as uuidv4 } from "uuid";
import {
  Search,
  Edit2,
  Trash2,
  Copy,
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";

interface ExamData {
  id: string;
  name: string;
  description: string;
  speciality: string;
  grade: string;
  year: string;
  subject: string;
  numQuestions: string;
  testType: string;
  correctAnswers: AnswerMap;
  removedQuestions: number[];
  questionGroups: Record<number, string>;
  session: "Normal" | "Rattrapage";
  rotation: string;
  type: "Clinique" | "Théorique";
}

const YEARS = ["2026", "2025", "2024", "2023", "2022", "2021", "2020"];

export default function EditExam() {
  const [exams, setExams] = useState<Array<{ id: string; data: ExamData }>>(
    []
  );
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [examData, setExamData] = useState<ExamData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchExamsList = async () => {
    if (!db) return;
    try {
      setIsLoading(true);
      const snapshot = await getDocs(collection(db, "exams"));
      const list = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        data: docSnap.data() as ExamData,
      }));
      setExams(list);
    } catch (err: unknown) {
      console.error(err);
      setStatusMessage({
        type: "error",
        text: "Erreur lors du chargement des examens.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchExamsList();
  }, []);

  const handleSelectToEdit = (examId: string, data: ExamData) => {
    setSelectedExamId(examId);
    setExamData({
      ...data,
      id: examId,
      correctAnswers: data.correctAnswers || {},
      removedQuestions: data.removedQuestions || [],
      questionGroups: data.questionGroups || {},
    });
    setStatusMessage(null);
  };

  const handleDeleteExam = async (examId: string, examName: string) => {
    if (
      !confirm(
        `Supprimer définitivement l'examen "${examName}" ? Cette action est irréversible.`
      )
    ) {
      return;
    }

    if (!db) return;

    try {
      await deleteDoc(doc(db, "exams", examId));
      setStatusMessage({
        type: "success",
        text: `Examen « ${examName} » supprimé.`,
      });
      setExams((prev) => prev.filter((item) => item.id !== examId));
      if (selectedExamId === examId) {
        setSelectedExamId("");
        setExamData(null);
      }
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      setStatusMessage({
        type: "error",
        text: `Erreur de suppression : ${msg}`,
      });
    }
  };

  const handleDuplicateExam = async (item: { id: string; data: ExamData }) => {
    if (!db) return;
    try {
      const newId = uuidv4();
      const newExam: ExamData = {
        ...item.data,
        id: newId,
        name: `${item.data.name} (Copie)`,
        correctAnswers: serializeAnswersForFirestore(
          item.data.correctAnswers || {}
        ),
        removedQuestions: item.data.removedQuestions || [],
        questionGroups: item.data.questionGroups || {},
      };
      await setDoc(doc(db, "exams", newId), newExam);
      setStatusMessage({
        type: "success",
        text: `Examen dupliqué.`,
      });
      fetchExamsList();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      setStatusMessage({
        type: "error",
        text: `Erreur de duplication : ${msg}`,
      });
    }
  };

  const handleFieldChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    if (!examData) return;
    setExamData({
      ...examData,
      [e.target.name]: e.target.value,
    });
  };

  const handleAnswersChange = (answers: ExamData["correctAnswers"]) => {
    if (!examData) return;
    setExamData({
      ...examData,
      correctAnswers: answers,
    });
  };

  const handleRemovedQuestionsChange = (questions: number[]) => {
    if (!examData) return;
    setExamData({ ...examData, removedQuestions: questions });
  };

  const handleQuestionGroupsChange = (groups: Record<number, string>) => {
    if (!examData) return;
    setExamData({ ...examData, questionGroups: groups });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId || !examData || !db) return;

    try {
      setIsSaving(true);
      setStatusMessage(null);

      const numQ = parseInt(examData.numQuestions, 10) || 30;
      const serializedAnswers = serializeAnswersForFirestore(
        examData.correctAnswers
      );
      const cleanedRemoved = Array.from(
        new Set(examData.removedQuestions || [])
      )
        .filter((q) => Number.isInteger(q) && q >= 1 && q <= numQ)
        .sort((a, b) => a - b);
      const cleanedGroups: Record<number, string> = {};
      Object.entries(examData.questionGroups || {}).forEach(([q, name]) => {
        const qNum = Number(q);
        if (qNum >= 1 && qNum <= numQ && name?.trim()) {
          cleanedGroups[qNum] = name.trim();
        }
      });

      const examRef = doc(db, "exams", selectedExamId);
      await updateDoc(examRef, {
        name: examData.name,
        description: examData.description,
        subject: examData.subject,
        speciality: examData.speciality,
        grade: examData.grade,
        year: examData.year,
        session: examData.session,
        rotation: examData.rotation,
        type: examData.type,
        numQuestions: examData.numQuestions,
        testType: examData.testType,
        correctAnswers: serializedAnswers,
        removedQuestions: cleanedRemoved,
        questionGroups: cleanedGroups,
      });

      setStatusMessage({
        type: "success",
        text: "Modifications enregistrées.",
      });
      fetchExamsList();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      setStatusMessage({
        type: "error",
        text: `Erreur lors de la sauvegarde : ${msg}`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredExams = useMemo(() => {
    return exams.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        item.data.name?.toLowerCase().includes(q) ||
        item.data.subject?.toLowerCase().includes(q) ||
        item.data.year?.toString().includes(q);

      const matchYear =
        yearFilter === "all" || item.data.year?.toString() === yearFilter;
      return matchQuery && matchYear;
    });
  }, [exams, searchQuery, yearFilter]);

  if (isLoading) {
    return (
      <div className="w-full max-w-5xl mx-auto space-y-5 animate-pulse">
        <div className="h-8 w-64 bg-zinc-900 rounded-lg" />
        <div className="h-14 w-full bg-zinc-900 rounded-2xl border border-zinc-800" />
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              className="h-24 w-full bg-zinc-900 rounded-2xl border border-zinc-800"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      {statusMessage && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 animate-in fade-in duration-150 ${
            statusMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}>
          <div className="flex items-center gap-2.5">
            {statusMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            aria-label="Fermer"
            onClick={() => setStatusMessage(null)}>
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {!examData ? (
        <div className="space-y-5">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-zinc-50 tracking-tight tabular-nums text-balance">
              Examens enregistrés ({exams.length})
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              Modifiez le corrigé, les questions annulées ou les sections d&apos;une épreuve.
            </p>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-3 sm:p-4 rounded-[20px] flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3"
                strokeWidth={1.75}
              />
              <input
                type="text"
                placeholder="Rechercher par titre ou module..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <select
              aria-label="Filtrer par année"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="all">Toutes les années</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 rounded-[20px] overflow-hidden shadow-xl">
            {filteredExams.length === 0 ? (
              <div className="p-8 text-center text-zinc-400 text-sm">
                Aucun examen ne correspond à votre recherche.
              </div>
            ) : (
              <div className="divide-y divide-zinc-800">
                {filteredExams.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-800/40 transition-colors duration-150">
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-zinc-400 tabular-nums">
                        {item.data.year || "—"}
                        {item.data.session ? ` · ${item.data.session}` : ""}
                        {` · ${item.data.numQuestions} QCM`}
                        {item.data.speciality ? ` · ${item.data.speciality}` : ""}
                      </div>

                      <h3 className="font-bold text-zinc-50 text-base text-balance">
                        {item.data.name}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        Module :{" "}
                        <span className="text-zinc-200">
                          {item.data.subject}
                        </span>
                        {item.data.grade ? ` · ${item.data.grade}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSelectToEdit(item.id, item.data)}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-bold bg-teal-500 hover:bg-teal-400 text-zinc-950 transition-colors duration-150 cursor-pointer touch-manipulation">
                        <Edit2 className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>Modifier</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDuplicateExam(item)}
                        className="p-2 rounded-[8px] text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors duration-150 cursor-pointer touch-manipulation"
                        title="Dupliquer"
                        aria-label="Dupliquer">
                        <Copy className="w-4 h-4" strokeWidth={1.75} />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteExam(item.id, item.data.name)
                        }
                        className="p-2 rounded-[8px] text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors duration-150 cursor-pointer touch-manipulation"
                        title="Supprimer"
                        aria-label="Supprimer">
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setExamData(null)}
              className="flex items-center gap-2 px-3 py-2 rounded-[8px] text-xs font-semibold text-zinc-300 hover:text-zinc-50 hover:bg-zinc-800 transition-colors duration-150 cursor-pointer">
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              <span>Retour à la liste</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-teal-500 hover:bg-teal-400 text-zinc-950 text-xs sm:text-sm font-bold transition-colors duration-150 cursor-pointer disabled:opacity-50">
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                  <span>Sauvegarde...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" strokeWidth={2} />
                  <span>Enregistrer</span>
                </>
              )}
            </button>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 rounded-[24px] p-4 sm:p-6 shadow-xl space-y-4">
            <h2 className="text-base font-bold text-zinc-50 text-balance">
              Détails de l&apos;examen : {examData.name}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Nom de l&apos;épreuve
                </label>
                <input
                  name="name"
                  value={examData.name}
                  onChange={handleFieldChange}
                  className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Module
                </label>
                <input
                  name="subject"
                  value={examData.subject}
                  onChange={handleFieldChange}
                  className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Année civile
                </label>
                <select
                  name="year"
                  value={examData.year}
                  onChange={handleFieldChange}
                  className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500">
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Session
                </label>
                <select
                  name="session"
                  value={examData.session}
                  onChange={handleFieldChange}
                  className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                  <option value="Normal">Normale</option>
                  <option value="Rattrapage">Rattrapage</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Nombre de questions
                </label>
                <input
                  type="number"
                  name="numQuestions"
                  value={examData.numQuestions}
                  onChange={handleFieldChange}
                  className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
          </div>

          <AdminAnswerGrille
            numQuestions={parseInt(examData.numQuestions, 10) || 30}
            answers={examData.correctAnswers || {}}
            onChange={handleAnswersChange}
            removedQuestions={examData.removedQuestions}
            onRemovedQuestionsChange={handleRemovedQuestionsChange}
            questionGroups={examData.questionGroups}
            onQuestionGroupsChange={handleQuestionGroupsChange}
            label="Clé de correction officielle"
          />

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setExamData(null)}
              className="px-5 py-2.5 rounded-[10px] bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer">
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-[10px] bg-teal-500 hover:bg-teal-400 text-zinc-950 text-xs sm:text-sm font-bold transition-colors duration-150 cursor-pointer disabled:opacity-50">
              {isSaving ? "Sauvegarde..." : "Enregistrer"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
