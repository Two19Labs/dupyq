"use client";

import { useEffect } from "react";

/** Opens the print dialog once the paper has rendered (used by "Download PDF"). */
export function AutoPrint() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, []);
  return null;
}
