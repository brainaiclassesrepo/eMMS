/** Models sometimes number steps themselves ("1. …", "Step 2: …"); the UI numbers them already. */
export function stripStepNumber(s: string) {
  return s.replace(/^\s*(?:step\s*)?\d+\s*[.):\-–]\s+/i, "");
}
