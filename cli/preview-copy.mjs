// Both preview hosts must disclose the same provider and billing choices before Begin.
export function previewCopy(assistant,voice,embedded=false) {
  const label = embedded ? "Game Master" : assistant ? (voice ? "Your coding assistant" : "Your coding assistant · no API key") : "OpenAI · paid API";
  const context = "the full module and private notebook";
  const charges = "Starting or restarting a story and making moves use paid requests.";
  const disclosure = embedded ? "Choose your next move." : assistant
    ? `Keep your assistant running. It receives your moves and ${context}. Progress lasts until you stop this preview.`
    : `OpenAI receives your moves and ${context}. ${charges} Progress lasts until you stop this preview.`;
  return {label,disclosure:disclosure + (voice
      ? " Listening sends spoken text and acting cues to ElevenLabs. New recordings use credits." : "")};
}
