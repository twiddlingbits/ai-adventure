export interface Listing {
  description?: string;
  difficulty?: string;
  duration?: string;
  updated?: string;
  cover?: string;
}

// Callers may pass full, private folder entries. Pick only public fields.
export function publicStoryCard(
  { id, title }: { id: string; title: string },
  { description, difficulty, duration, updated, cover }: Listing = {},
  { illustrated = false, video = false, sound = false } = {},
) {
  return { id, title, description, difficulty, duration, updated, cover, illustrated, video, sound };
}
