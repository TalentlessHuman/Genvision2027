// Nearby places to stay and eat around IIT Bombay, shown on the public "Stay & Food" page.
// These are only the starting list: admins edit it from the main site admin or the registration admin (saved as SiteContent key "nearby").
export const NEARBY_KEY = 'nearby';

export const nearbyDefaults = {
  title: 'Stay & food nearby',
  mealsNote: 'Paid participants get breakfast, lunch and high tea on both event days. The places below are for dinner and anything extra.',
  intro: 'Places to stay and eat around IIT Bombay, for anyone who could not get a room on campus or is waiting for payment or a room. Genvision is not linked with these places and does not take bookings for them. Prices and timings change, so please call or check before you go.',
  items: [
    { kind: 'stay', name: 'Powai Dormitory', address: 'Padmavati Devi Marg, opposite IIT Main Gate, Powai', distance: 'About 5 min walk from the Main Gate', price: 'Budget (₹)', details: 'AC dormitory beds with shared bathrooms. The closest option to campus.', phone: '', link: '' },
    { kind: 'stay', name: 'Red House Hostels', address: 'Padmavati Devi Marg, IIT Market, near IIT Main Gate, Powai', distance: 'About 8 min walk from the Main Gate', price: 'Budget (₹)', details: 'Dorm beds (4 per room) and private rooms, with Wi-Fi, AC and luggage storage.', phone: '', link: '' },
    { kind: 'stay', name: 'Zostel Mumbai', address: 'Karotra Niwas, off Military Road, Marol, Andheri East', distance: 'About 20–30 min by auto or cab', price: 'Budget to mid (₹₹)', details: 'Backpacker hostel with dorms, private rooms and a café. Adults only.', phone: '', link: '' },
    { kind: 'stay', name: 'Budget hotels in Powai', address: 'Powai and Chandivali', distance: 'About 1–6 km', price: 'Mid (₹₹)', details: 'Several budget hotels (OYO, FabHotels and others). Book through their apps or travel sites and read recent reviews first.', phone: '', link: '' },
    { kind: 'stay', name: 'Hotels in Hiranandani Gardens', address: 'Hiranandani Gardens, Powai (Rodas, The Beatle, Meluha – The Fern)', distance: 'About 1–2 km', price: 'Premium (₹₹₹₹)', details: 'Business hotels, useful for parents or anyone who wants a full hotel room.', phone: '', link: '' },
    { kind: 'food', name: 'Hotel Sadhana', address: 'Jai Bharat Chawl, opposite IIT Main Gate, Gokhale Nagar, Powai', distance: 'Opposite the Main Gate', price: 'Budget (₹)', details: 'Pure veg. Breakfast such as misal pav, poha, idli and dosa, and thalis. Open about 7 AM–11 PM.', phone: '+91 83696 73297', link: '' },
    { kind: 'food', name: 'Santosh Cafe', address: 'Laxmi Chawl, Gokhale Nagar, opposite IIT Main Gate, Powai', distance: 'Opposite the Main Gate', price: 'Budget (₹)', details: 'Kerala meals, veg and non-veg, such as parotta and curries. Open about 9 AM–11 PM.', phone: '+91 98332 40503', link: '' },
    { kind: 'food', name: 'Geeta Fast Food', address: 'Near IIT Main Gate, Powai', distance: 'Near the Main Gate', price: 'Budget (₹)', details: 'Veg thalis, breakfast and snacks. Also delivers through Zomato and Swiggy.', phone: '', link: '' },
    { kind: 'food', name: "Maddu's Mess", address: 'Start of Padmavati Road, about 100 m from the IIT Market Gate, Powai', distance: 'Near the Market Gate', price: 'Budget (₹)', details: 'Small breakfast stall that opens very early, around 4:30 AM.', phone: '', link: '' },
    { kind: 'food', name: 'Hotel Laxmi Next', address: 'A S Marg service road, near IIT Main Gate, Powai', distance: 'Near the Main Gate', price: 'Mid (₹₹)', details: 'Pure veg sit-down restaurant with North Indian, South Indian and Indo-Chinese food. Good for groups.', phone: '', link: '' },
    { kind: 'food', name: 'Gulmohar Restaurant (on campus)', address: '2nd floor, above Canara Bank, Main Gate Road, IIT Bombay', distance: 'Inside campus, near the Main Gate', price: 'Budget (₹)', details: 'Campus restaurant and canteen close to the Main Gate.', phone: '', link: '' },
    { kind: 'food', name: 'Chaayos (on campus)', address: 'Near Hostel 5, IIT Bombay', distance: 'Inside campus', price: 'Mid (₹₹)', details: 'Tea, snacks and light meals. Open about 8 AM–7 PM.', phone: '', link: '' },
    { kind: 'food', name: 'Café 92 (on campus)', address: 'PC Saxena Auditorium, next to the School of Management, IIT Bombay', distance: 'Inside campus', price: 'Budget (₹)', details: 'Café near the academic area.', phone: '', link: '' }
  ]
};

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Cleans a list sent by the registration admin. Throws a 400-style error for bad input.
export function cleanNearby(body) {
  const items = Array.isArray(body?.items) ? body.items : null;
  if (!items) throw Object.assign(new Error('Send the list of places.'), { status: 400 });
  if (items.length > 80) throw Object.assign(new Error('Keep the list to 80 places or fewer.'), { status: 400 });
  const clean = items.map(item => ({
    kind: item?.kind === 'food' ? 'food' : 'stay',
    name: text(item?.name, 120),
    address: text(item?.address, 250),
    distance: text(item?.distance, 80),
    price: text(item?.price, 60),
    details: text(item?.details, 500),
    phone: text(item?.phone, 40),
    link: text(item?.link, 500)
  }));
  const unnamed = clean.findIndex(item => !item.name);
  if (unnamed >= 0) throw Object.assign(new Error(`Place ${unnamed + 1} needs a name.`), { status: 400 });
  const badLink = clean.find(item => item.link && !/^https?:\/\/\S+$/i.test(item.link));
  if (badLink) throw Object.assign(new Error(`The link for ${badLink.name} must start with https:// or http://.`), { status: 400 });
  return {
    title: text(body?.title, 120) || nearbyDefaults.title,
    intro: text(body?.intro, 1000),
    ...(typeof body?.mealsNote === 'string' && { mealsNote: text(body.mealsNote, 400) }),
    items: clean
  };
}

// Saves the list. A request without a meals note keeps the saved one.
export async function saveNearby(SiteContent, body) {
  const nearby = cleanNearby(body);
  if (nearby.mealsNote === undefined) {
    const saved = await SiteContent.findOne({ key: NEARBY_KEY }).lean();
    nearby.mealsNote = saved?.content?.mealsNote ?? nearbyDefaults.mealsNote;
  }
  await SiteContent.updateOne({ key: NEARBY_KEY }, { $set: { content: nearby } }, { upsert: true });
  return nearby;
}
