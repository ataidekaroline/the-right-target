<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Private price monitor
- Keep sign-in at `/` and `/auth`, and private pages beneath the client-only `_authenticated` gate; every private server function must also validate the exclusive owner through auth middleware.
- Store all products, price history and offer comparisons in Lovable Cloud; query and invalidate product and detail keys together after mutations.
- Serper stays server-only in `prices.server.ts` (`SERPER_API_KEY`, else the gateway): one request per product (`webSearches`); sweeps skip what `needsSync` rejects; reject all offer URLs outside the approved store domain list.
- Search each approved store independently and persist its confirmation summary, so search ranking cannot suppress another store; store filters include secondary offers too.
- Use server-only gateway-backed Firecrawl for product-page fallbacks within the per-store budget in `READER_PAGES` (never above two per store per search, none for KaBuM!, Mercado Livre and Shopee); accept only matching structured product data, never login pages or snippets.
- The store list lives in `STORES`/`STORE_DOMAINS` (`monitor.ts`) and in the database functions `allowed_store`/`allowed_offer_url`; change them together. A store without readable JSON-LD gets its page read in `extractMarkupOffer`, which requires the page to name itself as the requested link and to show stock.
- Marketplaces carry a seller rule: Magalu only when sold and delivered by Magalu (partners only for "Livros"), Amazon preferring its own offers over partner sellers; Inpower stock comes from its `IsPurchasable` flag, not its JSON-LD.
- Amazon offers are keyed by ASIN (`canonicalOfferUrl`); a registered link of any store skips the title match (`linkKey`); the Amazon one replaces every other Amazon result. `amazonPrices` reads the price to pay first and a struck price only as `original_price`; stock is "Em estoque" or the buy button.
- `storesForCategory`: "Livros" searches `BOOK_STORES` plus marketplaces, others skip them; books validate only by `BOOK_RULES`.
- Categories live only in `CATEGORIES` (`monitor.ts`), read by form, filters and server validation.
- `collectOffers` reads stores in parallel behind one connection gate and merges results in store order, so results never depend on timing.
- Each store's own search page is the stock-aware candidate source next to Serper: KaBuM! by direct fetch, Pichau (prices and stock read from the search itself) and TerabyteShop (in-stock links only) through one Firecrawl read each per search.
- `price_history` holds one point per store per check; derive the best-price series with `bestHistory` and the card's store list with `cheapestPerStore`.
- `matchesProduct` requires every distinctive word of the product name; parentheses with "ou" are alternatives, and a comma-separated one lists the accepted brands.
- Never fabricate historical points or discounts. A current search observation is not a past price; label indexed prices and unconfirmed payment conditions explicitly.
- Use authenticated managed public server routes for daily synchronization; never create Edge Functions on this stack.
- Read AliExpress from its own search page (BRL cookie, Firecrawl fallback), never through Serper or item pages, which are captcha-walled; keep only listings `aliexpressTrust` accepts (Marcas+ tag `common_brand_plus_atm`, Choice tag `choice_atm`, or rating of 4.6 or more with at least 100 sales). Listings in a product's direct links skip the price filters, never the trust rule.
- Read Shopee prices only from its affiliate Open API (`shopee.server.ts`, signed with `SHOPEE_APP_ID`/`SHOPEE_APP_SECRET`); without those secrets Shopee stays searched but unpriced, because its pages require login.
- A sync stores a price only after two separate readings of the same offer agree (`confirmTwice`); interactive search reads once to stay fast.
- Derive the card's price-change note from price history (`priceStatus`) instead of storing it, so it cannot drift from the chart.
- Equivalent-listing checks call the AI Gateway SDK only in `equivalents.server.ts`; the model labels listings by index and `applyVerdicts` maps them back, so links, stores and prices never come from model output.
- Products without a store photo render `ProductArt` SVG illustrations styled only by theme tokens.
- Keep the SVG radar brand and favicon consistent; use semantic dark-theme tokens from `src/styles.css`.
- Price alerts go only to the n8n webhook in `ALERT_WEBHOOK_URL`, posted from `alerts.server.ts` after a sync stores a price; `shouldAlert` decides, and `last_alert_price` is written only after the webhook accepts, so a failed alert is retried on the next sync. Never add e-mail alerts.
- `searchVariants` widens only KaBuM!'s own search, which is free to read; paid searches keep one query per store.
- Before a sync stores anything, every offer passes `isValidProductTitle` (negative keywords: `always` terms reject anywhere, `item` terms only when the listing is that item, never when the product comes with it or its own name carries the term) and `passesPriceFloor` (35% of the goal). Add new keywords to `KIND_RULES`, not to ad-hoc regexes.
