export type TurnErrorCategory =
  "model_timeout" | "provider_refusal" | "invalid_reply" | "reply_truncated" | "gateway";

// The adapter must not attach provider responses or player content to this error.
export class TurnError extends Error {
  readonly category: TurnErrorCategory;
  constructor(category: TurnErrorCategory) {
    super(category);
    this.name = "TurnError";
    this.category = category;
  }
}
