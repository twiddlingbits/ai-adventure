// Shared by the browser and terminal. Gains are linear and fades are in milliseconds.
export const normalBackground = 0.2;
export const effectGain = (loop, speaking, background=normalBackground) =>
  (loop ? background : 0.55) * (speaking ? 0.5 : 1);
export const fadeTime = speaking => speaking ? 120 : 500;
