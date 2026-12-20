import shed from "../adventures/test/the-customs-shed/adventure.json" with { type: "json" };

// One source of variations for live trials and deterministic replay.
export function customs(variant = "ruby") {
  const a = structuredClone(shed);
  const [chest, ruby] = a.objects;
  const [open] = a.interactions;
  if (variant === "alarm")
    open.effect.firstUse = { text: "An alarm bell rings once.", interrupt: true };
  if (variant === "glass") {
    chest.container.reveal = "always";
    chest.examination = "The lid is clear glass.";
    chest.status[1].text = "The glass lid is closed.";
  }
  if (variant === "locked") {
    a.objects.push({ id: "lock", startingLocation: "shed", name: "Lock", aliases: ["padlock"],
      properties: { unlocked: false }, examination: "A padlock holds the lid down." });
    (open.requires ??= []).unshift({ if: [{ "lock.unlocked": true }], otherwise: "A padlock holds the lid down." });
  }
  if (variant === "two") {
    ruby.name = "Oval ruby";
    ruby.aliases = ["oval stone"];
    a.objects.push({ ...ruby, name: "Square ruby", aliases: ["square stone"], id: "square",
      examination: "The square gem sparkles." });
  }
  if (variant === "empty" || variant === "wrong") {
    a.objects.pop();
    delete a.locations[1].finish;
    if (variant === "wrong")
      a.objects.push({ id: "comb", name: "Comb", aliases: ["brush"], inside: "chest",
        portable: true, examination: "A wooden comb." });
  }
  return a;
}
