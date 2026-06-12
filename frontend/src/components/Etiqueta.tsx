import { eur, perUnit } from "../lib/format";
import { storeLabel } from "../lib/stores";
import type { ProductRow } from "../types";

/** Signature component: the best €/unit rendered as a physical shelf price tag. */
export function Etiqueta({ product, caption }: { product: ProductRow; caption?: string }) {
  const headline = product.promo_price ?? product.price;
  return (
    <div className="etiqueta inline-flex min-w-[15rem] flex-col">
      {caption && (
        <span className="text-[11px] font-600 uppercase tracking-wider opacity-70">
          {caption}
        </span>
      )}
      <div className="mt-0.5 flex items-baseline gap-2">
        <span className="font-mono text-2xl font-600 leading-none">{eur(headline)}</span>
        {product.unit_price != null && (
          <span className="font-mono text-[13px] opacity-80">
            {perUnit(product.unit_price, product.unit)}
          </span>
        )}
      </div>
      <span className="mt-1.5 truncate text-[13px] font-500">{product.name}</span>
      <span className="text-[12px] opacity-75">
        {storeLabel(product.store)}
        {product.brand ? ` · ${product.brand}` : ""}
      </span>
    </div>
  );
}
