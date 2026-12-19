"use client";

import { useState } from "react";

import { finishUpload } from "@/actions/documents";
import { DOCUMENT_MAX_BYTES } from "@/lib/documents/limits";
import type { ActionState } from "@/lib/utils/action-state";
import { sendFile, type Upload } from "@/lib/utils/send-file";

type Started =
  | { data: { id: string; upload: Upload }; error?: undefined }
  | { error: string; data?: undefined };

/** Asks for a place, sends the file there and has it checked. */
export function useUpload() {
  const [state, setState] = useState<ActionState>(null);
  const [step, setStep] = useState<string | null>(null);

  async function run(file: File, start: () => Promise<Started>): Promise<ActionState> {
    if (file.type !== "application/pdf") return { error: "Please choose a PDF file." };
    if (file.size === 0) return { error: "This file is empty." };
    if (file.size > DOCUMENT_MAX_BYTES) return { error: "The file must be 20 MB or smaller." };
    try {
      setStep("Starting…");
      const started = await start();
      if (!started.data) return { error: started.error };
      setStep("Sending the file…");
      if (!(await sendFile(started.data.upload, file))) {
        await finishUpload(started.data.id); // Gives the space back.
        return { error: "The file could not be sent after 3 tries. Please check your connection and try again." };
      }
      setStep("Checking the file…");
      return await finishUpload(started.data.id);
    } catch {
      return { error: "There is no connection. Please try again." };
    }
  }

  async function upload(file: File, start: () => Promise<Started>) {
    setState(null);
    const result = await run(file, start);
    setStep(null);
    setState(result);
    return !result?.error;
  }
  return { state, step, upload };
}
