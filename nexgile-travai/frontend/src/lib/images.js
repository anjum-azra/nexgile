// Curated local & royalty-free hospitality photography with guaranteed graceful fallback
export const LOCAL_IMAGES = {
  heroResort: '/images/hero-resort.jpg',
  suiteLuxury: '/images/suite-luxury.jpg',
  loginCourtyard: '/images/login-courtyard.jpg',
};

export const ROOM_TYPE_IMAGES = {
  Standard: [
    'https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=900&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1595576508898-0ad5c879a061?w=900&auto=format&fit=crop',
  ],
  Deluxe: [
    'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=900&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=900&auto=format&fit=crop',
  ],
  Executive: [
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=900&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=900&auto=format&fit=crop',
  ],
  Suite: [
    'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=900&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1591088398332-8a7791972843?w=900&auto=format&fit=crop',
  ],
  Villa: [
    'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=900&auto=format&fit=crop',
  ],
};

export const getRoomImage = (roomType, index = 0) => {
  const pool = ROOM_TYPE_IMAGES[roomType] || ROOM_TYPE_IMAGES.Deluxe;
  return pool[Math.abs(index) % pool.length];
};

export const DESTINATION_IMAGES = {
  Goa: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=900&auto=format&fit=crop',
  Mumbai: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=900&auto=format&fit=crop',
  Jaipur: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?w=900&auto=format&fit=crop',
  Manali: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=900&auto=format&fit=crop',
  Bengaluru: 'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?w=900&auto=format&fit=crop',
};

export const getDestinationImage = (location = '') => {
  const key = Object.keys(DESTINATION_IMAGES).find((k) => location.toLowerCase().includes(k.toLowerCase()));
  return key ? DESTINATION_IMAGES[key] : LOCAL_IMAGES.heroResort;
};

// Elegant SVG fallback data URI in deep forest & champagne tones (zero internet required)
export const FALLBACK_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#142D26"/>
          <stop offset="100%" stop-color="#223C34"/>
        </linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#g)"/>
      <circle cx="660" cy="110" r="140" fill="#C5A46D" opacity="0.09"/>
      <rect x="340" y="218" width="120" height="1" fill="#C5A46D" opacity="0.6"/>
      <text x="400" y="256" text-anchor="middle" fill="#F8F5EE" font-family="Georgia,serif" font-size="28" letter-spacing="6" opacity="0.9">TRAVAI</text>
      <text x="400" y="282" text-anchor="middle" fill="#C5A46D" font-family="system-ui,sans-serif" font-size="11" letter-spacing="4" opacity="0.85">SANCTUARY</text>
    </svg>`
  );
