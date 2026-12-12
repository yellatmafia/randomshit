// Order on the wheel follows the generating cycle: Mộc → Hỏa → Thổ → Kim → Thủy.
export const ELEMENTS = [
  { id: "moc", name: "Mộc", han: "木", en: "Wood", img: "/img/tree.jpg", soft: "#a6dc7e", color: "#2f8a4c", ink: "#ffffff" },
  { id: "hoa", name: "Hỏa", han: "火", en: "Fire", img: "/img/fire.jpg", soft: "#ffa978", color: "#d23b26", ink: "#ffffff" },
  { id: "tho", name: "Thổ", han: "土", en: "Earth", img: "/img/mountain.jpg", soft: "#a9b8e6", color: "#c8902a", ink: "#1b1408" },
  { id: "kim", name: "Kim", han: "金", en: "Metal", img: "/img/metal.jpg", soft: "#e3e3e8", color: "#d9dce1", ink: "#1b1d22" },
  { id: "thuy", name: "Thủy", han: "水", en: "Water", img: "/img/water.jpg", soft: "#a3def0", color: "#1e4f8f", ink: "#ffffff" },
] as const;

export type ElementId = (typeof ELEMENTS)[number]["id"];

export const ELEMENT_IDS = ELEMENTS.map((e) => e.id) as ElementId[];

export function getElement(id: string | null | undefined) {
  return ELEMENTS.find((e) => e.id === id) ?? null;
}
