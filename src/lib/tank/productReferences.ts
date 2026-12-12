import { SHELF } from "../../../config/tank/shelf";
import { ideaText, type Idea } from "./types";
const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]{4,}/g) ?? []);
/** Reference suggestions only. No product distance, embeddings or score enters evaluation. */
export function closestProducts(idea: Idea) {
  const text = ideaText(idea).toLowerCase();
  const tokens = words(text);
  return SHELF.map(product => {
    const named = text.includes(product.name.toLowerCase());
    const overlap = [...words(product.what_it_does)].filter(w => tokens.has(w)).length;
    return { product, named, overlap };
  }).filter(x => x.named || (x.product.industry === idea.industry && x.overlap > 0))
    .sort((a,b) => Number(b.named)-Number(a.named) || b.overlap-a.overlap).slice(0,2);
}
