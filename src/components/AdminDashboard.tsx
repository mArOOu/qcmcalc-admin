"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, db } from "@/lib/firebase-client";
import { useRouter } from "next/navigation";
import { setDoc, doc } from "firebase/firestore";
import { v4 as uuidv4 } from "uuid";
import AdminAnswerGrille from "./AdminAnswerGrille";
import {
  getAnswerSets,
  serializeAnswersForFirestore,
  type AnswerMap,
} from "@/lib/qcm-parser";
import { CheckCircle2, AlertCircle, Save, Loader2 } from "lucide-react";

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
const QUESTION_PRESETS = [20, 30, 40, 50, 60];

export default function AdminDashboard({
  onExamAdded,
}: {
  onExamAdded?: () => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [exam, setExam] = useState<ExamData>({
    id: uuidv4(),
    name: "",
    description: "",
    speciality: "Médecine",
    grade: "1ère année",
    year: "2025",
    subject: "",
    numQuestions: "30",
    testType: "partiallyNegative",
    correctAnswers: {},
    removedQuestions: [],
    questionGroups: {},
    session: "Normal",
    rotation: "1",
    type: "Théorique",
  });

  const router = useRouter();

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    if (auth) {
      unsubscribe = onAuthStateChanged(auth, (currentUser) => {
        if (!currentUser) router.push("/login");
        else setUser(currentUser);
      });
    } else {
      router.push("/login");
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [router]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    setExam({ ...exam, [e.target.name]: e.target.value });
  };

  const handleAnswersChange = (answers: ExamData["correctAnswers"]) => {
    setExam((prev) => ({
      ...prev,
      correctAnswers: answers,
    }));
  };

  const handleRemovedQuestionsChange = (questions: number[]) => {
    setExam((prev) => ({ ...prev, removedQuestions: questions }));
  };

  const handleQuestionGroupsChange = (groups: Record<number, string>) => {
    setExam((prev) => ({ ...prev, questionGroups: groups }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!exam.name.trim() || !exam.subject.trim()) {
      setStatusMessage({
        type: "error",
        text: "Veuillez renseigner le nom de l'examen et le module.",
      });
      return;
    }

    const numQ = parseInt(exam.numQuestions, 10) || 30;
    const serializedAnswers = serializeAnswersForFirestore(exam.correctAnswers);
    const cleanedRemoved = Array.from(new Set(exam.removedQuestions))
      .filter((q) => Number.isInteger(q) && q >= 1 && q <= numQ)
      .sort((a, b) => a - b);
    const cleanedGroups: Record<number, string> = {};
    Object.entries(exam.questionGroups).forEach(([q, name]) => {
      const qNum = Number(q);
      if (qNum >= 1 && qNum <= numQ && name?.trim()) {
        cleanedGroups[qNum] = name.trim();
      }
    });

    const answeredCount = Object.keys(serializedAnswers).filter(
      (k) =>
        !cleanedRemoved.includes(Number(k)) &&
        getAnswerSets(serializedAnswers[Number(k)]).length > 0
    ).length;

    if (answeredCount === 0) {
      setStatusMessage({
        type: "error",
        text: "Veuillez définir au moins une réponse dans la clé de correction.",
      });
      return;
    }

    if (!db) {
      setStatusMessage({
        type: "error",
        text: "Erreur de connexion à Firestore.",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const examId = exam.id || uuidv4();
      const examRef = doc(db, "exams", examId);

      await setDoc(examRef, {
        ...exam,
        id: examId,
        correctAnswers: serializedAnswers,
        removedQuestions: cleanedRemoved,
        questionGroups: cleanedGroups,
      });

      setStatusMessage({
        type: "success",
        text: `Examen « ${exam.name} » enregistré dans la base.`,
      });

      setExam({
        id: uuidv4(),
        name: "",
        description: "",
        speciality: exam.speciality,
        grade: exam.grade,
        year: exam.year,
        subject: "",
        numQuestions: exam.numQuestions,
        testType: exam.testType,
        correctAnswers: {},
        removedQuestions: [],
        questionGroups: {},
        session: exam.session,
        rotation: exam.rotation,
        type: exam.type,
      });

      if (onExamAdded) {
        onExamAdded();
      }
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      setStatusMessage({
        type: "error",
        text: `Erreur lors de l'enregistrement : ${msg}`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 animate-pulse">
        <div className="h-44 rounded-[24px] bg-zinc-900 border border-zinc-800" />
        <div className="h-52 rounded-[24px] bg-zinc-900 border border-zinc-800" />
      </div>
    );
  }

  const numQInt = parseInt(exam.numQuestions, 10) || 30;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-extrabold text-zinc-50 tracking-tight text-balance">
          Nouvelle épreuve de Constantine
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          Renseignez les métadonnées, les sections éventuelles et la clé officielle.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-center gap-2.5 animate-in fade-in duration-150 ${
            statusMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}>
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-zinc-900/90 border border-zinc-800 rounded-[24px] p-4 sm:p-6 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-zinc-50">
            1. Informations de l&apos;épreuve
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Titre de l&apos;examen *
              </label>
              <input
                name="name"
                required
                value={exam.name}
                onChange={handleChange}
                placeholder="Ex: Cardiologie EMD1 2025"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Module *
              </label>
              <input
                name="subject"
                required
                value={exam.subject}
                onChange={handleChange}
                placeholder="Ex: Cardiologie"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300">
              Description
            </label>
            <textarea
              name="description"
              rows={2}
              value={exam.description}
              onChange={handleChange}
              placeholder="Ex: Épreuve théorique et clinique — Faculté de Médecine de Constantine"
              className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800 rounded-[24px] p-4 sm:p-6 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-zinc-50">
            2. Classification académique
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Filière
              </label>
              <select
                name="speciality"
                value={exam.speciality}
                onChange={handleChange}
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                <option value="Médecine">Médecine</option>
                <option value="Pharmacie">Pharmacie</option>
                <option value="Chirurgie Dentaire">Chirurgie Dentaire</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Année d&apos;étude
              </label>
              <select
                name="grade"
                value={exam.grade}
                onChange={handleChange}
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                <option value="1ère année">1ère Année</option>
                <option value="2ème année">2ème Année</option>
                <option value="3ème année">3ème Année</option>
                <option value="4ème année">4ème Année</option>
                <option value="5ème année">5ème Année</option>
                <option value="6ème année">6ème Année</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Année civile
              </label>
              <select
                name="year"
                value={exam.year}
                onChange={handleChange}
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500">
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Session
              </label>
              <select
                name="session"
                value={exam.session}
                onChange={handleChange}
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                <option value="Normal">Session Normale</option>
                <option value="Rattrapage">Session de Rattrapage</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Type
              </label>
              <select
                name="type"
                value={exam.type}
                onChange={handleChange}
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                <option value="Théorique">Théorique</option>
                <option value="Clinique">Clinique</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Rotation
              </label>
              <input
                name="rotation"
                value={exam.rotation}
                onChange={handleChange}
                placeholder="Ex: 1, 2, ou EMD"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800 rounded-[24px] p-4 sm:p-6 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-zinc-50">
            3. Barème et nombre de questions
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-300">
                Total de questions
              </label>
              <div className="flex flex-wrap gap-1.5 tabular-nums">
                {QUESTION_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() =>
                      setExam({ ...exam, numQuestions: p.toString() })
                    }
                    className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                      exam.numQuestions === p.toString()
                        ? "bg-teal-500 text-zinc-950 font-bold"
                        : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                    }`}>
                    {p} QCM
                  </button>
                ))}
              </div>
              <input
                type="number"
                min="1"
                max="200"
                value={exam.numQuestions}
                onChange={(e) =>
                  setExam({ ...exam, numQuestions: e.target.value })
                }
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500 mt-1"
                placeholder="Nombre personnalisé"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-300">
                Mode de correction
              </label>
              <select
                name="testType"
                value={exam.testType}
                onChange={handleChange}
                className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                <option value="partiallyNegative">
                  Partielle (Constantine : toute erreur = 0 pt)
                </option>
                <option value="allOrNothing">
                  Tout ou Rien (combinaison exacte)
                </option>
                <option value="partiallyPositive">
                  Système Américain (points négatifs)
                </option>
                <option value="QCSs">QCS (Choix Simple)</option>
              </select>
            </div>
          </div>
        </div>

        <AdminAnswerGrille
          numQuestions={numQInt}
          answers={exam.correctAnswers}
          onChange={handleAnswersChange}
          removedQuestions={exam.removedQuestions}
          onRemovedQuestionsChange={handleRemovedQuestionsChange}
          questionGroups={exam.questionGroups}
          onQuestionGroupsChange={handleQuestionGroupsChange}
          label="4. Clé de correction officielle"
        />

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-zinc-950 font-bold text-sm transition-colors duration-150 cursor-pointer disabled:opacity-50 touch-manipulation">
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                <span>Enregistrement...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" strokeWidth={2} />
                <span>Enregistrer l&apos;examen</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
