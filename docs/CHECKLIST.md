# Development checklist

## Built
- [x] Database, migrations, Row Level Security, server functions
- [x] All 25 customer screens, plus rider screen
- [x] Admin: dashboard, products, categories, inventory, orders, customers, support, marketing, locations, delivery, reports and CSV, settings, roles
- [x] Cash on delivery; bank transfer and mobile money with manual verification
- [x] In-app notifications
- [x] In-app account deletion, plus a `/delete-account` web page in the dashboard
- [x] Hosted Supabase project: database, seed data, Mix by Yas, `delete-account` function
- [x] Original logo, black / white / gold design

## Needed before launch
- [ ] Email sender (SMTP), Reset Password template, first administrator
- [ ] Host the admin dashboard
- [ ] Privacy policy and contact email (Google Play will not publish without them)
- [ ] Real business details, policies, products, photos, delivery charges
- [ ] Run account deletion once on the hosted project
- [ ] Device testing on Android and iOS
- [ ] Test password recovery, image uploads and push on the hosted project
- [ ] Independent security review and a backup restore test

## Not built or limited
- [ ] Automatic mobile money / card payments (needs a chosen provider, merchant account and API keys; card stays disabled)
- [ ] Automatic expiry of unpaid orders (they hold stock until cancelled)
- [ ] Limits against someone placing many fake cash orders (no phone verification)
- [ ] Location-specific settings are stored but the app does not act on any yet
- [ ] Configurable cancellation rules (the rule is fixed)
- [ ] Personalised recommendations ("Recommended" shows featured products)
- [ ] Notifications for support replies; SMS or email order messages
- [ ] Swahili or other languages
