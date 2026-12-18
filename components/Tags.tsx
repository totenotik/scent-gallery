import type { Product } from "@/lib/catalog";
import { keys, labels, categories } from "@/lib/oil";
import "./oil.css";
export function Tags({ p }: { p: Product }) {
  return (
    <div className="oilTags">
      {keys(categories).map((k) =>
        p[k]?.length ? (
          <div key={k}>
            <small>{categories[k]}</small>
            {labels(p, k).map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        ) : null,
      )}
    </div>
  );
}
