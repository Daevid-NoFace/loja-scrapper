import { ExternalLink } from "lucide-react";

import { eur, mass, parseMinKg, perUnit } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { storeLabel } from "../lib/stores";
import type { ProductRow } from "../types";

/** Signature component: the best €/unit rendered as a physical shelf price tag.
 *  With a `url` on the product the whole tag becomes the link to the store page. */
export function Etiqueta({
  product,
  caption,
  linkTitle,
}: {
  product: ProductRow;
  caption?: string;
  linkTitle?: string;
}) {
  const { d } = useI18n();
  const headline = product.promo_price ?? product.price;
  // Loose goods are priced per kg but sold from a minimum weight up — spell that
  // out, so the €/kg headline is never mistaken for what lands on the receipt.
  const minKg = parseMinKg(product.quantity);
  const minLine =
    minKg && headline != null
      ? d.cmpMinPurchase
          .replace("{qty}", mass(minKg))
          .replace("{price}", eur(headline * minKg))
      : null;
  // Anchor when the scrape captured a product page, plain tag otherwise.
  const Tag = product.url ? "a" : "div";
  const linkProps = product.url
    ? {
        href: product.url,
        target: "_blank",
        rel: "noreferrer",
        title: linkTitle,
        "aria-label": `${product.name} — ${linkTitle ?? ""}`.trim(),
      }
    : {};
  return (
    <Tag
      {...linkProps}
      className="etiqueta group inline-flex min-w-[15rem] flex-col no-underline"
    >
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
      {minLine && (
        <span className="mt-1 font-mono text-meta opacity-70">{minLine}</span>
      )}
      <span className="mt-1.5 truncate text-body font-500">{product.name}</span>
      <span className="flex items-center gap-1.5 text-meta opacity-75">
        {storeLabel(product.store)}
        {product.brand ? ` · ${product.brand}` : ""}
        {product.url && (
          <ExternalLink
            size={12}
            strokeWidth={2.5}
            className="shrink-0 opacity-0 transition-opacity duration-200 ease-out-expo group-hover:opacity-100"
            aria-hidden
          />
        )}
      </span>
    </Tag>
  );
}
