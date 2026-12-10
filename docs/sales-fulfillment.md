# Sales fulfillment integration

The dashboard uses the existing admin session and `NEXT_PUBLIC_BASE_URL`, retaining `/dreamplanet/api/v1`. All documented catalog, order and shipping requests use POST JSON. Package responses use `data`; the other responses use `response`.

## Setup

- Set `GOOGLE_MAPS_API_KEY` in the local and deployment environments. Keep its value in the environment settings, not source code. `next.config.mjs` explicitly exposes this variable for the Google Maps browser SDK, so the key remains browser-visible and requires website/API restrictions.
- Enable Maps JavaScript API and Places API (New) for that key. Browser website restrictions must allow the dashboard origins. Restart the development server or rebuild the deployment after changing the variable.
- Selecting a Google suggestion obtains the real coordinates, street, city, country and available region/postcode metadata. Contact name remains editable and is required; saved contacts are preserved, with the signed-in admin name used as the initial value for a new contact. Pickup phone and email are required in the listing form. Pickup phones reuse the existing searchable country selector from Add Member/Admin Invite. The selected country supplies its dial code; numbers are saved with `+` and 7–15 digits, without formatting separators. Nigeria defaults to +234 and its local trunk zero is removed. Other countries retain their national digits, including significant zeros. A country code alone is incomplete. Selected pickup addresses must contain a valid phone number and email before continuing or saving, including edits to older listings with missing contact details. Existing accepted-order address snapshots are not rewritten by listing edits.
- Editing address text invalidates the previously selected coordinates. An unselected address cannot be submitted. Clearing the address sends null; unchanged addresses are omitted during edits.
- Packages are fetched for Terminal Africa. Purchasable variants require real local package IDs, positive cm/kg dimensions and weight, and provider package ID/code. Packages can be applied to all variants or selected individually.

## Connected screens

The existing Categories and Listings screens cover guide operations 1–16: category CRUD/status, package read/create, listing CRUD/status/category assignment, inventory/single-variant reads and listing activity. Images use the existing uploader; variant IDs and reserved quantities are preserved.

Orders covers operation 17 with source-wide statistics and server-side filters/pagination. Both order drawers and `/orders/[id]` load canonical details and real milestone/activity records. Shipping opens the operational queue, then the selected order and shipment using their distinct IDs.

Operations 18–29 are implemented in `lib/fulfillmentApi.ts`: detail, shipment queue, activity, processing/readiness, pickup/drop-off preparation, pickup scheduling options, drop-off locations, confirmation, tracking refresh, manual handover, manual delivery confirmation and cancellation.

Only DreamPlanet fulfillment is mutable. Preparation and confirmation use the current returned rate/option/location IDs. Accepted addresses and package snapshots are read-only at shipping. Buyer fee approvals are handled in the buyer app; the dashboard waits and reloads. Confirmed bookings remain ready until physical handover. Manual delivery records handover and requires a USD fee no higher than the checkout fee. Cancellation displays the actual wallet credit, including zero, and distinguishes pending cancellation from completed cancellation. Paid source stock is restored manually through inventory when reusable.

Schedule pickup loads rates, then scheduling options for the chosen courier. Separate date/time controls appear only when selection is required and the response supplies structured dates; otherwise the returned provider labels are shown. No arbitrary dates or times are invented. A missing label can use returned date/time fields, including ISO `date` and `time_from`/`time_to`; the timestamp's clock time is not treated as an appointment. Options without readable scheduling details cannot be selected. If `selection_required` is false, returned windows are informational, confirmation omits a pickup option, and the UI explains that no slot selection is required. Empty required slots, incomplete choices and provider failures have distinct messages. Courier drop-off prepares its own rates before loading depots for the selected courier; an empty depot response means that courier returned no locations for this shipment, not that every courier is unavailable. Rates/options/location requests time out after 30 seconds with an actionable error; booking confirmation is not automatically retried.

Creator-delivered and Printful-delivered orders have separate source tabs with independent search/status filters and pagination. Each list request sends one scalar fulfillment source. Table totals use filtered `totalDocs`; cards use the selected source's statistics. Catalog-category filtering is shown only for platform orders. Digital orders remain available in their existing separate source.

Third-party lists display every purchased item's seller username, quantity and accepted line total. Details load with the returned numeric order ID and show the purchased line, creator, store product and variant IDs, accepted unit prices, line totals, payment totals, saved customer delivery contact and provider tracking. Seller links use the detail creator ID; list positions are never matched to detail positions. Missing seller profiles stay unavailable. Printful can omit local shipment groups. Third-party details expose only details/timeline views and no fulfillment mutations or unsupported activity calls.

Dependent details, actions and order statistics reload after mutations. Provider errors never become success notifications. Unknown/500 outcomes require a successful detail reload before another action. Pending fee approvals and cancellations poll while the view is visible.

## Backend gaps

The guide explicitly provides no endpoint for listing-specific orders/date filtering, listing-specific creator membership, or category activity history. Those panels retain explanatory empty states. Listing units sold and revenue use returned totals with a zero fallback; listing-specific order and creator counts currently show zero until totals are available.

## Validation

Run `npm run test:catalog`, `npm run test:orders`, `npm run test:third-party-orders`, `npm run test:fulfillment`, and `npm run build`. Third-party tests include the supplied guide's complete Creator/Printful list/detail response bodies. The HTTP fixtures simulate Google/courier/payment results and cannot establish live provider availability or production schema readiness.
