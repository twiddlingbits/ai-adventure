// Only synthetic CLI checks import this helper. The meter is shared with live play.
import { callable } from "../../backend/classic/ai/callable.ts";
import { localModel } from "../../backend/shared/local-model.mjs";

let meter;
export function liveMaster(options) {
  meter ??= localModel(process.env, process.env.EVAL_MODEL);
  return callable({ retryInterpretation: true, model: meter.model, direct: meter.transport(), ...options });
}
