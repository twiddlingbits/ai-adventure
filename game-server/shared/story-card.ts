export interface Listing {
  description?: string;
  difficulty?: string;
  duration?: string;
  cover?: string;
}

// Both engines may pass full, private folder entries. Pick only public fields.
export function publicStoryCard(
  { id, title }: { id: string; title: string },
  { description, difficulty, duration, cover }: Listing = {},
  { illustrated = false, video = false, sound = false } = {},
) {
  return { id, title, description, difficulty, duration, cover, illustrated, video, sound };
}
