"use client";

import { db } from "@/lib/firebase-client";
import { setDoc, doc } from "firebase/firestore";
import { serializeAnswersForFirestore } from "@/lib/qcm-parser";
import exams from "../../public/data/exams.json";

export default function UploadExams() {
  const handleUpload = async () => {
    console.log("Upload started");
    if (!db) {
      console.error("Firebase not initialized");
      alert("Database not available");
      return;
    }
    try {
      for (const exam of exams.exams) {
        const fixedExam = {
          ...exam,
          correctAnswers: serializeAnswersForFirestore(exam.correctAnswers),
        };

        const examRef = doc(db, "exams", fixedExam.id);
        await setDoc(examRef, fixedExam);
        console.log(`✅ Uploaded: ${fixedExam.name}`);
      }
      alert("All exams uploaded!");
    } catch (error) {
      console.error("❌ Upload error:", error);
    }
  };

  return (
    <div className="p-4">
      <button
        onClick={handleUpload}
        className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
        Upload Exams to Firebase
      </button>
    </div>
  );
}
