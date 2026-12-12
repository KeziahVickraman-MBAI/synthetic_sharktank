import { closestProducts } from "@/lib/tank/productReferences";
import type { Idea } from "@/lib/tank/types";
export default function ProductReferences({ idea, full = false }: { idea: Idea; full?: boolean }) {
  const matches = closestProducts(idea);
  return <section className="space-y-2 border-t border-line pt-4">
    <h3 className="text-sm font-semibold">Closest products</h3>
    <p className="text-xs text-mist">Assumption: these are suggested comparisons, not a verified nearest match. They do not affect scores.</p>
    {!matches.length ? <p className="text-sm text-mist">No sourced comparison in this catalogue. Research similar products before deciding.</p> : <ul className="space-y-3 text-sm">{matches.map(({ product }) => <li key={product.id}><p><strong>{product.name}</strong> <span className="text-xs text-mist">· Evidence: recorded product reference</span></p><p className="text-mist-hi">{product.what_it_does}</p>{full && <p className="text-xs text-mist">{product.maker} · {product.status.replaceAll("_", " ")} · checked {product.checked_on}</p>}<p>{product.sources.map((source,i) => <span key={source.url}>{i > 0 && " · "}<a href={source.url} target="_blank" rel="noopener noreferrer" className="dt-link">{full ? source.label : `Source ${i+1}`}</a></span>)}</p></li>)}</ul>}
  </section>;
}
