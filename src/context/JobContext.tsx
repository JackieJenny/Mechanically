// src/context/JobContext.tsx  (or app/_context — adjust import paths to taste)
// Shared state for one diagnosis "job": the video analysis (kicked off on the
// video page, resolves later) and the confirmed number plate (captured on the
// plate page, used at invoice time). Survives navigation between pages.
import React, { createContext, useContext, useRef, useState, ReactNode } from "react";

const HOST = "172.20.10.4";                 // <-- your laptop Wi-Fi IP
const BACKEND = `http://${HOST}:8000`;
const SLUG = "hyundai-iload-ezu765";        // single-car hard focus

type Contract = any;  // your full contract shape

type JobState = {
  // video analysis
  analyzing: boolean;
  contract: Contract | null;
  analyzeError: string | null;
  // plate
  plate: string;
};

type JobApi = JobState & {
  startVideoAnalysis: (videoUri: string) => void;   // fire-and-forget, runs in background
  setPlate: (p: string) => void;
  reset: () => void;
};

const JobContext = createContext<JobApi | null>(null);

export function JobProvider({ children }: { children: ReactNode }) {
  const [analyzing, setAnalyzing] = useState(false);
  const [contract, setContract] = useState<Contract | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [plate, setPlate] = useState("");

  // start the (slow, up to ~5 min) analysis in the background and return
  // immediately so the UI can move to the plate page.
  function startVideoAnalysis(videoUri: string) {
    setAnalyzing(true);
    setContract(null);
    setAnalyzeError(null);

    const form = new FormData();
    form.append("slug", SLUG);
    form.append("video", { uri: videoUri, name: "walkaround.mp4", type: "video/mp4" } as any);

    fetch(`${BACKEND}/analyze-video`, { method: "POST", body: form })
      .then((r) => r.json())
      .then((c) => { setContract(c); setAnalyzing(false); })
      .catch((e) => { setAnalyzeError(String(e?.message || e)); setAnalyzing(false); });
  }

  function reset() {
    setAnalyzing(false); setContract(null); setAnalyzeError(null); setPlate("");
  }

  return (
    <JobContext.Provider
      value={{ analyzing, contract, analyzeError, plate, startVideoAnalysis, setPlate, reset }}
    >
      {children}
    </JobContext.Provider>
  );
}

export function useJob() {
  const ctx = useContext(JobContext);
  if (!ctx) throw new Error("useJob must be used inside <JobProvider>");
  return ctx;
}
