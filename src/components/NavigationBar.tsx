"use client";

import React, { useEffect, useState } from "react";
import HITlogo from "./HITLogo";
import Link from "next/link";
import { auth } from "@/lib/firebase-client";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { LogOut, ExternalLink } from "lucide-react";

export default function NavigationBar() {
  const [user, setUser] = useState<User | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (auth) {
      return onAuthStateChanged(auth, (u) => {
        setUser(u);
      });
    }
  }, []);

  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
      router.push("/login");
    }
  };

  return (
    <header
      style={{ backgroundColor: "rgba(9, 9, 11, 0.92)" }}
      className="sticky top-0 z-40 w-full border-b border-zinc-800 backdrop-blur-md">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin" className="w-32 md:w-36 block">
            <HITlogo />
          </Link>
          <span className="h-4 w-[1px] bg-zinc-800" />
          <span className="text-xs font-semibold text-zinc-300">Admin</span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <Link
            href="https://linktr.ee/Health._it"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1.5 text-zinc-400 hover:text-zinc-50 transition-colors duration-150">
            <span>Health IT</span>
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
          </Link>

          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-zinc-900 border border-zinc-800 text-zinc-200 hover:text-rose-300 hover:bg-rose-500/10 transition-colors duration-150 cursor-pointer font-medium touch-manipulation">
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Déconnexion</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
