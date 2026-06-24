import { eur, perUnit } from "../lib/format";
import { storeLabel } from "../lib/stores";
import type { ProductRow } from "../types";

/** Signature component: the best €/unit rendered as a physical shelf price tag. */
export function Etiqueta({ product, caption }: { product: ProductRow; caption?: string }) {
  const headline = product.promo_price ?? product.price;
  return (
    <div className="etiqueta inline-flex min-w-[15rem] flex-col">
      {caption && (
        <span className="text-label font-600 uppercase tracking-wider opacity-70">
          {caption}
        </span>
      )}
      <div className="mt-0.5 flex items-baseline gap-2">
        <span className="font-mono text-h1 font-600 leading-none">{eur(headline)}</span>
        {product.unit_price != null && (
          <span className="font-mono text-body opacity-80">
            {perUnit(product.unit_price, product.unit)}
          </span>
        )}
      </div>
      <span className="mt-1.5 truncate text-body font-500">{product.name}</span>
      <span className="text-meta opacity-75">
        {storeLabel(product.store)}
        {product.brand ? ` · ${product.brand}` : ""}
      </span>
    </div>
  );
}
