"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

/** Remounts its children so mount animations can be watched again. */
export function Replay({ children }: { children: ReactNode }) {
  const [run, setRun] = useState(0);

  return (
    <div>
      <div key={run}>{children}</div>
      <Button variant="text" className="mt-4" onClick={() => setRun((r) => r + 1)}>
        Replay
      </Button>
    </div>
  );
}
