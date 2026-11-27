"use client";

import { useState, useEffect } from "react";
import AdminDashboard from "@/components/AdminDashboard";
import EditExam from "@/components/EditExam";
import UploadExams from "@/components/UploadExams";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase-client";
import { onAuthStateChanged } from "firebase/auth";
import { Layers, PlusCircle, UploadCloud } from "lucide-react";

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<"manage" | "add" | "bulk">("manage");
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    setIsLoading(true);
    let unsubscribe: (() => void) | undefined;

    if (auth) {
      unsubscribe = onAuthStateChanged(auth, (user) => {
        if (!user) {
          router.push("/login");
        }
        setIsLoading(false);
      });
    } else {
      router.push("/login");
      setIsLoading(false);
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [router]);

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-zinc-950 py-8 px-4">
        <div className="max-w-5xl mx-auto space-y-6 animate-pulse">
          <div className="h-12 w-full max-w-md mx-auto bg-zinc-900 rounded-2xl border border-zinc-800" />
          <div className="h-14 w-full bg-zinc-900 rounded-2xl border border-zinc-800" />
          <div className="space-y-3">
            <div className="h-24 w-full bg-zinc-900 rounded-2xl border border-zinc-800" />
            <div className="h-24 w-full bg-zinc-900 rounded-2xl border border-zinc-800" />
            <div className="h-24 w-full bg-zinc-900 rounded-2xl border border-zinc-800" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-zinc-950 text-zinc-50 py-6 sm:py-8 px-3 sm:px-4">
      <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
        {/* Top Tab Bar */}
        <div className="flex items-center justify-center">
          <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 p-1.5 rounded-2xl bg-zinc-900 border border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab("manage")}
              className={`flex items-center justify-center gap-1.5 px-3 sm:px-5 py-2.5 rounded-[10px] text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer touch-manipulation ${
                activeTab === "manage"
                  ? "bg-teal-500 text-zinc-950 font-bold"
                  : "text-zinc-300 hover:text-zinc-50"
              }`}>
              <Layers className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Gérer</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("add")}
              className={`flex items-center justify-center gap-1.5 px-3 sm:px-5 py-2.5 rounded-[10px] text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer touch-manipulation ${
                activeTab === "add"
                  ? "bg-teal-500 text-zinc-950 font-bold"
                  : "text-zinc-300 hover:text-zinc-50"
              }`}>
              <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Ajouter</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("bulk")}
              className={`flex items-center justify-center gap-1.5 px-3 sm:px-5 py-2.5 rounded-[10px] text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer touch-manipulation ${
                activeTab === "bulk"
                  ? "bg-teal-500 text-zinc-950 font-bold"
                  : "text-zinc-300 hover:text-zinc-50"
              }`}>
              <UploadCloud className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Import JSON</span>
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="animate-in fade-in duration-150">
          {activeTab === "manage" && <EditExam />}
          {activeTab === "add" && (
            <AdminDashboard onExamAdded={() => setActiveTab("manage")} />
          )}
          {activeTab === "bulk" && (
            <div className="max-w-2xl mx-auto bg-zinc-900/90 border border-zinc-800 rounded-[24px] p-6 shadow-xl text-center space-y-4">
              <h2 className="text-lg font-bold text-zinc-50 text-balance">
                Import JSON en masse vers Firestore
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 text-pretty">
                Synchronisez le catalogue local{" "}
                <code className="text-zinc-200 font-mono">exams.json</code> vers
                la collection Firestore{" "}
                <code className="text-zinc-200 font-mono">exams</code>.
              </p>
              <UploadExams />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
