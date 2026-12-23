# Administrator guide

## Set up the shop (in this order)
1. **Settings:** store name, logo, phone, WhatsApp, email, address, About, FAQ, Privacy policy, Terms (include your cancellation and refund rules).
2. **Settings > Payment methods:** add one per market and tick Enabled. For bank transfer or mobile money, write the account or till details in the instructions.
3. **Delivery:** add a method, then a zone, then a charge and delivery days. Without this, customers cannot check out.
4. **Products:** save the product first, then add images, variations and (optionally) market prices.
5. **Inventory:** add stock for each variation in each market. A product appears in a market only after this.

## Daily work
- **Orders:** open an order and move it Confirmed > Processing > Shipped > Out for delivery > Delivered.
- **Bank / mobile money:** check the customer's reference on your statement, then "Confirm money received". The order cannot be processed until you do.
- **Cash on delivery:** record the cash (rider or staff) before marking Delivered.
- **Cancellations:** unpaid, unconfirmed orders cancel themselves on request. Others show "Cancel requested" for you to decide. An order already shipped cannot be cancelled here.
- **Refunds:** send the money through your bank or mobile money first, then "Record refund". Cancel or deliver the order first. Returned goods are not restocked automatically after delivery; adjust Inventory.
- **Unpaid orders keep stock reserved.** Review pending orders and cancel abandoned ones.

## Expanding
- New region in Tanzania: Locations > Regions, assign it to a market, add districts, then check delivery zones.
- New country: add the currency, country and market; then regions and districts, exchange rate (or market prices), stock, delivery and payment methods.
- Without an exchange rate or market price, products are not sold in a market with a different currency.
- Fixed coupon amounts and delivery charges: charges are in the market's currency; coupons are converted using your rates.

## Roles
Staff register in the app first, then a Super Administrator adds their role under **Staff & roles**.

| Role | Access |
|---|---|
| Super administrator | Everything, including roles |
| Administrator | Everything except roles |
| Store manager | Products, stock, orders, marketing, reports, customers |
| Inventory manager | Products and stock |
| Order manager | Orders and customers |
| Delivery | Assigned deliveries in the mobile app (Account > My deliveries) |

A role limited to one location can work with that location's stock and orders. Changing shared things (products, categories, marketing, support replies, account status) needs a role for All locations.
