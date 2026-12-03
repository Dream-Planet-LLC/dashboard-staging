This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.

## Admin catalog integration

Categories and listings use the admin category/listing API through `lib/catalogApi.ts` and the shared admin JWT client. Set `NEXT_PUBLIC_BASE_URL` to the backend origin including `/dreamplanet/api/v1` (local backend: `http://localhost:5001/dreamplanet/api/v1`). Images upload through the existing `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` configuration before saving their HTTPS URLs.

Lists use server search, status/category filters, and pagination. UI "Published" maps to the API's `published` status. Listing editing loads Overview and Inventory separately; variants retain frontend UUIDs and removals are sent in `deleted_variant_ids`. Blank drafts, null base-price overrides, and zero prices are supported. Category assignment changes update each listing while preserving its other categories. These multi-listing writes are separate transactions; partial failures retain the editor selection for retry.

Orders, creator listings, and category activity are unavailable in this contract and show explanatory empty states. Category list timestamps are retained as received; the frontend does not infer a timezone for timezone-less values.

Run `npm run test:catalog` for the isolated HTTP contract checks and `npm run build` for production validation. The tests use an in-memory fixture API and never call the configured backend. For a disposable browser verification environment, run `node __tests__/support/catalog-server.cjs` and `node __tests__/support/catalog-preview.cjs` in separate terminals, then visit `http://127.0.0.1:3019/login`. The preview uses a separate build folder and overrides its API URL without changing `.env`. The fixture login accepts dummy inputs and returns a test-only token; it does not authenticate against the real backend.
