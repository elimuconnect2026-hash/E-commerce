export type Lang = 'sw' | 'en';
let current: Lang = 'sw';
export const setCurrentLang = (l: Lang) => { current = l; };

/** English text is the key. Anything not listed here (for example product names) is shown unchanged. */
const sw: Record<string, string> = {
  'Open your order and tap Pay now, then approve the request on your phone.': 'Fungua oda yako, bonyeza Lipa sasa, kisha kubali ombi kwenye simu yako.',
  'Online payment is not open yet. Please contact customer support.': 'Malipo ya mtandaoni bado hayajafunguliwa. Tafadhali wasiliana na huduma kwa wateja.',
  'Add a delivery address before placing your order.': 'Weka anwani ya kupokelea kwanza ndipo utume oda.', 'Choose a payment method before placing your order.': 'Chagua njia ya malipo kabla ya kutuma oda.',
  // shop management
  'Manage shop': 'Simamia duka', 'Shop location': 'Duka lilipo', 'Where is your shop? (type it yourself)': 'Duka lako lipo wapi? (andika mwenyewe)', 'Save shop location': 'Hifadhi eneo la duka',
  'Shop: {address}': 'Duka: {address}', 'Product categories': 'Aina za bidhaa', 'New category name': 'Jina la aina mpya', 'Add category': 'Ongeza aina', 'Or type a new category': 'Au andika aina mpya',
  'Products in the shop': 'Bidhaa zilizopo dukani', 'Sold out': 'Imeisha', 'In stock: {n}': 'Zilizopo: {n}', 'Delete product': 'Futa bidhaa', 'No products yet.': 'Bado hakuna bidhaa.',
  'This product will be removed from the shop. Old orders keep their records.': 'Bidhaa hii itaondolewa dukani. Kumbukumbu za oda za zamani zitabaki.',
  'You do not have permission to manage the shop.': 'Huna ruhusa ya kusimamia duka.', 'Enter a category name (2 to 40 letters).': 'Andika jina la aina (herufi 2 hadi 40).', 'That category already exists.': 'Aina hiyo tayari ipo.',
  // FimiPay
  'Payment history': 'Historia ya malipo', 'You have no payments yet.': 'Bado huna malipo.', 'Pay now by phone (FimiPay)': 'Lipa sasa kwa simu (FimiPay)',
  'Test mode: no real money is taken.': 'Hali ya majaribio: pesa halisi haikatwi.', 'Mobile money number': 'Namba ya simu ya malipo', 'Pay now': 'Lipa sasa',
  'Approve the request on your phone by entering your PIN.': 'Kubali ombi kwenye simu yako kwa kuweka namba ya siri.', 'Payment failed or was cancelled. You can try again.': 'Malipo yameshindikana au yameghairiwa. Unaweza kujaribu tena.',
  'Check payment status': 'Angalia hali ya malipo', 'Payment confirmed': 'Malipo yamethibitishwa', 'Payment not started': 'Malipo hayajaanza', 'Could not check': 'Imeshindikana kuangalia',
  // navigation
  Home: 'Mwanzo', Categories: 'Aina', Wishlist: 'Nilizopenda', Cart: 'Kikapu', Account: 'Akaunti', Product: 'Bidhaa', Products: 'Bidhaa', Search: 'Tafuta', Filters: 'Chuja',
  'Sign in': 'Ingia', 'Create account': 'Jisajili', 'Reset password': 'Badili nenosiri', 'Your location': 'Eneo lako', Checkout: 'Kamilisha oda', 'Delivery addresses': 'Anwani za kupokelea',
  Address: 'Anwani', Payment: 'Malipo', 'Order placed': 'Oda imetumwa', 'My orders': 'Oda zangu', 'Order details': 'Maelezo ya oda', 'Track order': 'Fuatilia oda', 'My profile': 'Wasifu wangu',
  Notifications: 'Arifa', 'Customer support': 'Huduma kwa wateja', 'About us': 'Kuhusu sisi', 'Privacy policy': 'Sera ya faragha', 'Terms and conditions': 'Vigezo na masharti', 'My deliveries': 'Mizigo ya kupeleka', 'Add product': 'Ongeza bidhaa',
  // general
  Yes: 'Ndiyo', No: 'Hapana', Save: 'Hifadhi', Saved: 'Imehifadhiwa', Edit: 'Hariri', Delete: 'Futa', Remove: 'Ondoa', Close: 'Funga', Send: 'Tuma', Skip: 'Ruka', Next: 'Endelea', All: 'Zote', Free: 'Bure', Change: 'Badilisha', Choose: 'Chagua', Default: 'Chaguo-msingi',
  'Try again': 'Jaribu tena', 'Could not complete': 'Haikufanikiwa', 'Loading…': 'Inapakia…',
  // onboarding
  'Fashion and technology': 'Mitindo na teknolojia', 'Clothing, accessories, phones and laptops in one store.': 'Nguo, vifaa vya urembo, simu na kompyuta katika duka moja.',
  'Shop for your location': 'Nunua kulingana na eneo lako', 'See what is available near you, with delivery charges before you pay.': 'Ona kinachopatikana karibu nawe, na gharama ya usafirishaji kabla ya kulipa.',
  'Follow every order': 'Fuatilia kila oda', 'Track your order from confirmation to your door.': 'Fuatilia oda yako tangu kuthibitishwa hadi mlangoni.', 'Start shopping': 'Anza kununua',
  // home and catalogue
  'Flash sales': 'Punguzo la muda mfupi', 'Special offers': 'Ofa maalum', 'Best sellers': 'Zinazouzwa zaidi', 'New arrivals': 'Bidhaa mpya', 'Recommended for you': 'Tunazokupendekezea', 'Recently viewed': 'Ulizotazama karibuni',
  'See all': 'Ona zote', 'Search products and brands': 'Tafuta bidhaa na chapa', 'New products are coming to your area soon.': 'Bidhaa mpya zinakuja eneo lako hivi karibuni.',
  Clothing: 'Nguo', Accessories: 'Vifaa vya urembo', 'Mobile Phones': 'Simu', 'Laptops & Computers': 'Kompyuta', 'No categories yet.': 'Hakuna aina bado.', 'All {name}': '{name} zote',
  'Your saved items are not available in this location.': 'Bidhaa ulizohifadhi hazipatikani eneo hili.', 'Your wishlist is empty.': 'Hujahifadhi bidhaa yoyote.', 'Browse products': 'Tazama bidhaa',
  'Results for “{term}”': 'Matokeo ya “{term}”', 'No products match your selection.': 'Hakuna bidhaa inayolingana.', 'Search products, brands or SKU': 'Tafuta bidhaa, chapa au SKU', 'Search with filters': 'Tafuta kwa kuchuja',
  'Recent searches': 'Ulizotafuta karibuni', 'Clear history': 'Futa historia', Department: 'Idara', Type: 'Aina', Brand: 'Chapa', 'Minimum price': 'Bei ya chini', 'Maximum price': 'Bei ya juu', Availability: 'Upatikanaji', 'In stock only': 'Zilizopo tu',
  'Sort by': 'Panga kwa', Newest: 'Mpya zaidi', 'Price: low to high': 'Bei: ndogo hadi kubwa', 'Price: high to low': 'Bei: kubwa hadi ndogo', 'Top rated': 'Zenye nyota nyingi', 'Show results': 'Onyesha matokeo', 'Clear filters': 'Ondoa vichujio',
  // product
  'This product is not available in your location.': 'Bidhaa hii haipatikani eneo lako.', 'Out of stock': 'Imeisha', 'In stock ({n} available)': 'Ipo ({n} zinapatikana)', 'Only {n} available': 'Zimebaki {n} tu', 'Only {n} left': 'Zimebaki {n} tu',
  'Add to cart': 'Weka kikapuni', 'Added to cart': 'Imewekwa kikapuni', 'Buy now': 'Nunua sasa', Description: 'Maelezo', 'No description provided.': 'Hakuna maelezo.', Specifications: 'Sifa', Condition: 'Hali', Warranty: 'Dhamana',
  Reviews: 'Maoni', 'No reviews yet.': 'Hakuna maoni bado.', 'Your rating (after delivery)': 'Tathmini yako (baada ya kupokea)', Comment: 'Maoni', 'Submit review': 'Tuma maoni', 'Thank you for your review': 'Asante kwa maoni yako', 'You may also like': 'Unaweza pia kupenda',
  'Flash sale until {date}': 'Punguzo hadi {date}', 'Tap the image to zoom, drag to move': 'Gusa picha kuikuza, buruta kuisogeza', Size: 'Saizi', Colour: 'Rangi', Material: 'Aina ya kitambaa', Storage: 'Hifadhi',
  // cart and checkout
  'use your cart': 'utumie kikapu', 'use your wishlist': 'utumie orodha yako', 'save addresses': 'uhifadhi anwani', 'check out': 'ukamilishe oda', 'see your orders': 'uone oda zako', 'see notifications': 'uone arifa', 'edit your profile': 'uhariri wasifu', 'see deliveries': 'uone mizigo', 'Sign in to {what}': 'Ingia ili {what}',
  'Your cart is empty.': 'Kikapu chako ni tupu.', 'Not available in this location': 'Haipatikani eneo hili', 'Coupon code': 'Namba ya punguzo', 'Apply coupon': 'Tumia punguzo', 'Remove coupon': 'Ondoa punguzo',
  Subtotal: 'Jumla ndogo', 'Coupon discount': 'Punguzo', Delivery: 'Usafirishaji', 'Calculated at checkout': 'Itahesabiwa wakati wa oda', Total: 'Jumla kuu', 'You save {amount} on sale prices': 'Umeokoa {amount} kwa bei za punguzo',
  'Your details': 'Taarifa zako', 'Deliver to': 'Peleka kwa', 'Add address': 'Ongeza anwani', 'Add a delivery address in {area} or change your location.': 'Ongeza anwani iliyo {area} au badilisha eneo lako.', 'your area': 'eneo lako',
  'Delivery method': 'Njia ya usafirishaji', 'Delivery is not yet configured for this address. Please contact support.': 'Usafirishaji bado haujawekwa kwa anwani hii. Wasiliana nasi.', 'Estimated {days} day(s).': 'Makadirio: siku {days}.',
  'No payment method selected': 'Hujachagua njia ya malipo', 'Order summary': 'Muhtasari wa oda', 'Place order · {total}': 'Tuma oda · {total}', 'Order not placed': 'Oda haikutumwa',
  'No payment methods are available here yet. Please contact support.': 'Bado hakuna njia ya malipo hapa. Wasiliana nasi.', 'Contact support': 'Wasiliana nasi', 'Pay in cash when your order arrives.': 'Lipa taslimu oda ikifika.', 'Payment instructions appear after ordering.': 'Maelekezo ya malipo yataonekana baada ya kuagiza.',
  'Send the order total by Mix by Yas to 0716386396 or 0778308677. Then open your order and enter the transaction reference. Your order is processed after we confirm the money arrived.': 'Tuma jumla ya oda kwa Mix by Yas kwenda 0716386396 au 0778308677. Kisha fungua oda yako uweke namba ya muamala. Oda itashughulikiwa baada ya sisi kuthibitisha pesa imefika.',
  'Order #{n} received': 'Oda #{n} imepokelewa', 'Total {total}. We will notify you when it is confirmed.': 'Jumla {total}. Tutakujulisha ikithibitishwa.', 'Complete your payment': 'Kamilisha malipo', 'Contact support for payment details.': 'Wasiliana nasi kwa maelezo ya malipo.',
  'Then open the order and enter your transaction reference. It is marked paid only after our team verifies it.': 'Kisha fungua oda uweke namba ya muamala. Itahesabiwa imelipwa baada ya timu yetu kuhakiki.', 'View order': 'Tazama oda', 'Continue shopping': 'Endelea kununua',
  // orders
  'You have no orders yet.': 'Bado huna oda.', 'Load more': 'Pakia zaidi', 'Order #{n}': 'Oda #{n}', 'Placed {date}': 'Iliagizwa {date}', Items: 'Bidhaa', 'Payment · {name}': 'Malipo · {name}', 'Delivery · {name}': 'Usafirishaji · {name}', 'Status: {status}': 'Hali: {status}',
  'Awaiting verification': 'Inasubiri uhakiki', 'Reference sent: {ref}': 'Namba uliyotuma: {ref}', 'Transaction reference': 'Namba ya muamala', 'Submit reference': 'Tuma namba ya muamala', 'Cancel order': 'Ghairi oda', 'Do you want to cancel this order?': 'Unataka kughairi oda hii?',
  'Cancellation requested. Our team will review it.': 'Ombi la kughairi limetumwa. Timu yetu italipitia.', 'Unpaid orders that are not yet confirmed are cancelled immediately. Others are reviewed by our team.': 'Oda ambayo haijalipwa wala kuthibitishwa hughairiwa mara moja. Nyingine hupitiwa na timu yetu.',
  Reason: 'Sababu', 'Order cancelled': 'Oda imeghairiwa', 'Cancellation requested': 'Ombi la kughairi limetumwa', 'Could not cancel': 'Haikuweza kughairi', 'Rate your items': 'Tathmini bidhaa zako', 'Review {name}': 'Toa maoni: {name}', 'Get help with this order': 'Pata msaada kuhusu oda hii',
  'Expected {from} – {to}': 'Inatarajiwa {from} – {to}', Pending: 'Inasubiri', Confirmed: 'Imethibitishwa', Processing: 'Inaandaliwa', Shipped: 'Imesafirishwa', 'Out for delivery': 'Iko njiani kwako', Delivered: 'Imefika', Cancelled: 'Imeghairiwa', Refunded: 'Pesa imerudishwa', Unpaid: 'Haijalipwa', Paid: 'Imelipwa', Failed: 'Imeshindikana', Open: 'Wazi', Answered: 'Imejibiwa', Closed: 'Imefungwa',
  // addresses
  'No saved addresses yet.': 'Hujahifadhi anwani bado.', 'Tap to deliver here': 'Gusa kupeleka hapa', 'Delete address': 'Futa anwani', 'Could not delete': 'Haikuweza kufuta', 'Add new address': 'Ongeza anwani mpya',
  'Label (Home, Office…)': 'Jina la anwani (Nyumbani, Ofisi…)', 'Recipient name': 'Jina la mpokeaji', 'Contact number': 'Namba ya simu', District: 'Wilaya', Region: 'Mkoa', Country: 'Nchi', City: 'Mji', 'All areas': 'Maeneo yote',
  'Type your region': 'Andika mkoa wako', 'Type your district': 'Andika wilaya yako', 'Ward or neighbourhood (Shehia / Mtaa)': 'Shehia / Kata / Mtaa', 'Street, building or landmark': 'Barabara, jengo au alama maarufu', 'Delivery notes (optional)': 'Maelezo ya ziada (si lazima)',
  'Default address': 'Anwani kuu', 'Not default': 'Si kuu', 'Save address': 'Hifadhi anwani', 'Enter the recipient, district and street.': 'Weka jina la mpokeaji, wilaya na mtaa.', 'Enter a valid phone number.': 'Weka namba sahihi ya simu.', 'Type your region and district.': 'Andika mkoa na wilaya yako.',
  'Pin my location': 'Weka pini ya eneo langu', 'Update location pin': 'Sasisha pini ya eneo', 'Remove pin': 'Ondoa pini', 'Location pinned': 'Eneo limewekwa pini', 'Open in Maps': 'Fungua kwenye ramani', 'Location permission was not granted.': 'Ruhusa ya eneo haikutolewa.', 'Could not get your location. Turn on GPS and try again.': 'Eneo halikupatikana. Washa GPS kisha jaribu tena.',
  'We do not serve this country yet.': 'Bado hatuhudumii nchi hii.', 'No delivery areas are open yet.': 'Hakuna maeneo ya usafirishaji bado.', 'Save location': 'Hifadhi eneo',
  // account, sign in
  'My account': 'Akaunti yangu', 'Location: {place}': 'Eneo: {place}', choose: 'chagua', 'Sign out': 'Toka', 'Create your account': 'Fungua akaunti yako', 'Full name': 'Jina kamili', Email: 'Barua pepe', 'Phone number': 'Namba ya simu', 'Password (at least 8 characters)': 'Nenosiri (angalau herufi 8)',
  'Read the terms and privacy policy': 'Soma vigezo na sera ya faragha', 'Enter your name.': 'Weka jina lako.', 'Password must be at least 8 characters.': 'Nenosiri liwe na angalau herufi 8.', 'Check your email': 'Angalia barua pepe yako', 'Confirm your address, then sign in.': 'Thibitisha barua pepe yako, kisha ingia.',
  'Welcome back': 'Karibu tena', Password: 'Nenosiri', 'Forgot password?': 'Umesahau nenosiri?', 'Create an account': 'Fungua akaunti', 'We will email you a code to reset your password.': 'Tutakutumia namba kwa barua pepe ili ubadili nenosiri.', 'Send code': 'Tuma namba', 'Send again': 'Tuma tena',
  'If an account exists for that address, a code is on its way.': 'Kama akaunti ipo, namba inakuja.', 'Code from the email': 'Namba kutoka kwenye barua pepe', 'New password': 'Nenosiri jipya', 'Set new password': 'Weka nenosiri jipya', 'Password changed': 'Nenosiri limebadilishwa',
  'Invalid login credentials': 'Barua pepe au nenosiri si sahihi', 'Email not confirmed': 'Barua pepe bado haijathibitishwa',
  'Offers and new products': 'Ofa na bidhaa mpya', 'Send me offers': 'Nitumie ofa', 'No offers': 'Sitaki ofa', 'Turn on push notifications': 'Washa arifa za simu', 'Delete my account': 'Futa akaunti yangu', 'Delete account': 'Futa akaunti',
  'Your sign-in, profile, addresses, wishlist and reviews are removed. Order totals are kept without your contact details. This cannot be undone.': 'Akaunti, wasifu, anwani, ulizohifadhi na maoni yako vitafutwa. Rekodi za oda zinabaki bila mawasiliano yako. Huwezi kurudisha.', 'Account deleted': 'Akaunti imefutwa', 'Not deleted': 'Haikufutwa', Profile: 'Wasifu',
  // notifications, support, policies, deliveries
  'No notifications yet.': 'Hakuna arifa bado.', 'Mark all as read': 'Weka zote zimesomwa', 'Chat on WhatsApp': 'Ongea nasi WhatsApp', 'Email {email}': 'Tuma email: {email}', 'Call {phone}': 'Piga simu: {phone}', 'Visit us': 'Tutembelee',
  'Contact details will be published soon. You can send us a message below.': 'Mawasiliano yatawekwa karibuni. Unaweza kututumia ujumbe hapa chini.', 'Frequently asked questions': 'Maswali yanayoulizwa sana', 'Send an inquiry': 'Tuma ujumbe', 'Sign in to send an inquiry.': 'Ingia ili utume ujumbe.', Subject: 'Kichwa', Message: 'Ujumbe', 'Message sent': 'Ujumbe umetumwa', 'Reply: {text}': 'Jibu: {text}', 'Could not open': 'Haikuweza kufungua',
  'This page has not been published yet. Please contact customer support if you have a question.': 'Ukurasa huu bado haujachapishwa. Kama una swali, wasiliana nasi.',
  'No deliveries assigned to you.': 'Huna mizigo ya kupeleka.', 'Collect {amount}': 'Pokea {amount}', 'Start delivery': 'Anza kupeleka', 'I have received the cash': 'Nimepokea pesa', 'Confirm cash': 'Thibitisha pesa', 'Did you receive {amount}?': 'Umepokea {amount}?', 'Received by / note': 'Aliyepokea / maelezo', 'Confirm delivered': 'Thibitisha imefika', 'Could not update': 'Haikuweza kusasisha',
  // staff
  'Open admin dashboard': 'Fungua dashibodi ya admin', 'Product name': 'Jina la bidhaa', 'Price (TZS)': 'Bei (TZS)', 'Quantity in stock': 'Idadi iliyopo (stock)', Category: 'Aina', Subcategory: 'Aina ndogo', 'Choose photo': 'Chagua picha', 'Change photo': 'Badilisha picha', 'Save product': 'Hifadhi bidhaa', 'Product added': 'Bidhaa imeongezwa', Colours: 'Rangi', 'Same design in different colours? Add them all here. The price is the same for every colour.': 'Muundo mmoja kwa rangi tofauti? Ziongeze zote hapa. Bei ni ile ile kwa kila rangi.', 'New payment received': 'Malipo mapya yamepokelewa', 'All products': 'Bidhaa zote', 'Shop now': 'Nunua sasa', 'Delivered in Unguja, Pemba and Dar es Salaam.': 'Tunafikisha Unguja, Pemba na Dar es Salaam.', 'Ward and street (where we deliver)': 'Shehia na mtaa (tutakapoleta mzigo)', 'Choose your region and district.': 'Chagua mkoa na wilaya yako.', 'Enter your ward and street.': 'Andika shehia na mtaa wako.', 'Account created': 'Akaunti imefunguliwa', 'Add your delivery address under Account.': 'Ongeza anwani yako kwenye Akaunti.', 'Type the quantity for colour number {n}.': 'Andika idadi ya rangi namba {n}.', 'Type the quantity in stock.': 'Andika idadi iliyopo.', 'Change quantity': 'Badilisha idadi', 'Save quantities': 'Hifadhi idadi', 'Colour name (e.g. Black)': 'Jina la rangi (mfano Nyeusi)', 'Colour {n}': 'Rangi {n}', 'Quantity of this colour': 'Idadi ya rangi hii', 'Remove colour': 'Ondoa rangi', 'Choose photos of all colours': 'Chagua picha za rangi zote', 'Add a colour without a photo': 'Ongeza rangi bila picha', 'SKU (optional)': 'SKU (si lazima)',
  'Enter the name, category and price.': 'Weka jina, aina na bei.', 'You do not have permission to add products.': 'Huna ruhusa ya kuongeza bidhaa.', 'Choose your location first.': 'Chagua eneo lako kwanza.',
};

export function tr(text: string, vars?: Record<string, string | number>) {
  let out = current === 'sw' ? sw[text] ?? text : text;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}
