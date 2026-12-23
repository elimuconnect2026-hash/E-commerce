# Testing report — 23 December 2026

## Passed
| Check | Result |
|---|---|
| Database and security tests (PostgreSQL 16) | 59 of 59 |
| Hosted database compared with the tested one (columns, constraints, functions, indexes, policies, triggers, column grants) before the final access tightening | Identical |
| Hosted function access after tightening | Matches the tested database |
| Browser journey: admin + customer app (web build) against PostgreSQL, Supabase Auth and PostgREST running locally | 18 of 18 steps, no console or HTTP errors |
| TypeScript checks, admin production build, Android and iOS JavaScript bundles | Pass |

Database tests cover: permissions and Row Level Security, server-side totals and tampered prices, duplicate submission, two buyers racing for the last item, stock restore on cancel, payment verification, refunds, coupons, market currency and pricing, flash sales, reports, disabled accounts.

Browser journey: admin sign-in, settings, delivery setup, product with image and variation, stock, coupon; customer onboarding, location, registration, search and sort, wishlist, cart, address, cash-on-delivery checkout; admin fulfilment; tracking, notifications, review, support reply, reports and CSV, sign out and in, market switch with currency change, rider cash delivery.

## Not tested
- The apps running against the hosted project (sign-up, checkout, uploads).
- The deployed `delete-account` function and the delete buttons.
- Real Supabase Storage (a small stand-in was used for image uploads, so upload permissions are untested).
- Physical Android or iOS devices, or an installable APK/IPA.
- Password recovery and email confirmation (need an email sender).
- Push notifications; the `send-push` function has never been run.
- In the screens: bank transfer and refunds (tested in the database only), product editing and deletion, banners, flash sales, campaigns, image zoom, WhatsApp, email and share links.
- Load, performance, accessibility audit, independent security review.

## Dependency audit
Admin: no known vulnerabilities. Mobile: `npm audit` reports issues in Expo's build tooling; the suggested forced fix changes major versions, so it was not applied. Re-check when Expo publishes updates.

## Supabase security check
Warnings remain for `SECURITY DEFINER` functions that visitors or signed-in users can call. This is intended: browsing needs four of them, and the others check the caller's permissions themselves.
