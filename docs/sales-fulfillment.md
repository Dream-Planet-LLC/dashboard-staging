# Sales fulfillment integration

The dashboard uses the existing admin session and `NEXT_PUBLIC_BASE_URL`, retaining `/dreamplanet/api/v1`. All documented catalog, order and shipping requests use POST JSON. Package responses use `data`; the other responses use `response`.

## Setup

- Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in the local and deployment environments. The supplied key is stored only in the ignored local `.env.local`, not in source code.
- Enable Maps JavaScript API and Places API (New) for that key. Browser website restrictions must allow the dashboard origins. Restart the development server or rebuild the deployment after changing the variable.
- Selecting a Google suggestion obtains the real coordinates, street, city, country and available region/postcode metadata. Contact name remains editable and is required; saved contacts are preserved, with the signed-in admin name used as the initial value for a new contact. Phone and email are optional.
- Editing address text invalidates the previously selected coordinates. An unselected address cannot be submitted. Clearing the address sends null; unchanged addresses are omitted during edits.
- Packages are fetched for Terminal Africa. Purchasable variants require real local package IDs, positive cm/kg dimensions and weight, and provider package ID/code. Packages can be applied to all variants or selected individually.

## Connected screens

The existing Categories and Listings screens cover guide operations 1–16: category CRUD/status, package read/create, listing CRUD/status/category assignment, inventory/single-variant reads and listing activity. Images use the existing uploader; variant IDs and reserved quantities are preserved.

Orders covers operation 17 with source-wide statistics and server-side filters/pagination. Both order drawers and `/orders/[id]` load canonical details and real milestone/activity records. Shipping opens the operational queue, then the selected order and shipment using their distinct IDs.

Operations 18–29 are implemented in `lib/fulfillmentApi.ts`: detail, shipment queue, activity, processing/readiness, pickup/drop-off preparation, pickup scheduling options, drop-off locations, confirmation, tracking refresh, manual handover, manual delivery confirmation and cancellation.

Only DreamPlanet fulfillment is mutable. Preparation and confirmation use the current returned rate/option/location IDs. Accepted addresses and package snapshots are read-only at shipping. Buyer fee approvals are handled in the buyer app; the dashboard waits and reloads. Confirmed bookings remain ready until physical handover. Manual delivery records handover and requires a USD fee no higher than the checkout fee. Cancellation displays the actual wallet credit, including zero, and distinguishes pending cancellation from completed cancellation. Paid source stock is restored manually through inventory when reusable.

Dependent details, actions and order statistics reload after mutations. Provider errors never become success notifications. Unknown/500 outcomes require a successful detail reload before another action. Pending fee approvals and cancellations poll while the view is visible.

## Backend gaps

The guide explicitly provides no endpoint for listing-specific orders/date filtering, listing-specific creator membership, or category activity history. Those panels remain pending. Listing sales/revenue placeholder fields are displayed as pending rather than verified statistics.

## Validation

Run `npm run test:catalog`, `npm run test:orders`, `npm run test:fulfillment`, and `npm run build`. The HTTP fixtures simulate Google/courier/payment results and cannot establish live provider availability or production schema readiness.
