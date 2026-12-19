// Only synthetic CLI checks import this helper. The meter is shared with live play.
import { callable } from "../backend/ai/callable.ts";
import { vertex } from "./vertex.mjs";

let meter;
export function liveMaster(options) {
  meter ??= vertex(process.env);
  return callable({ retryInterpretation: true, direct: meter.transport(), ...options });
}
