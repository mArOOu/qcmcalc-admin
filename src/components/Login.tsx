"use client";

import { auth } from "@/lib/firebase-client";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, Mail, ShieldAlert, ArrowRight, Loader2 } from "lucide-react";
import HITlogo from "./HITLogo";

export default function LogIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!auth) {
      setErrorMessage("Service d'authentification Firebase non disponible.");
      return;
    }

    if (!email || !password) {
      setErrorMessage("Veuillez renseigner votre email et mot de passe.");
      return;
    }

    try {
      setLoading(true);
      await signInWithEmailAndPassword(auth, email, password);
      router.push("/admin");
    } catch (error: unknown) {
      console.error(error);
      const err = error as { code?: string; message?: string };
      if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/user-not-found" ||
        err.code === "auth/wrong-password"
      ) {
        setErrorMessage("Identifiants incorrects. Veuillez vérifier vos accès.");
      } else {
        setErrorMessage(
          err.message || "Échec de connexion à la console administrateur."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center p-4 bg-zinc-950">
      <div className="w-full max-w-md bg-zinc-900/90 border border-zinc-800 rounded-[24px] p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="space-y-2 text-center">
          <div className="w-36 mx-auto pb-2">
            <HITlogo />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-zinc-50 tracking-tight text-balance">
            Connexion administrateur
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 text-pretty">
            Gérez les épreuves et corrigés officiels Health IT.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center gap-2.5 p-3 rounded-[10px] bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs animate-in fade-in duration-150">
            <ShieldAlert className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="text-xs font-semibold text-zinc-300">
              Adresse email
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3"
                strokeWidth={1.75}
              />
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@healthit.dz"
                className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 placeholder-zinc-500 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition-colors duration-150"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="text-xs font-semibold text-zinc-300">
              Mot de passe
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3"
                strokeWidth={1.75}
              />
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-[10px] text-zinc-50 placeholder-zinc-500 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition-colors duration-150"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-[10px] bg-teal-500 hover:bg-teal-400 text-zinc-950 font-bold text-sm transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 touch-manipulation">
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                <span>Connexion...</span>
              </>
            ) : (
              <>
                <span>Se connecter</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
