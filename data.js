// 4 farklı İstanbul/mahalle sokağına dağıtılan 4 sokak kedisinin tanımları.
const CATS_DATA = [
  {
    id: "black",
    name: "Siyah Kedi",
    streetId: "istanbul",
    initialHunger: 65,
    motion: "sit",
    pos: { left: 25, bottom: 13, width: 14 },
    hazalApproach: { left: 40, bottom: 3 }
  },
  {
    id: "tabby",
    name: "Tekir Kedi",
    streetId: "bakery",
    initialHunger: 55,
    motion: "sit",
    pos: { left: 36, bottom: 10, width: 14 },
    hazalApproach: { left: 52, bottom: 3 }
  },
  {
    id: "calico",
    name: "Üç Renkli Kedi",
    streetId: "park",
    initialHunger: 45,
    motion: "walk",
    pos: { left: 58, bottom: 14, width: 15 },
    hazalApproach: { left: 42, bottom: 3 }
  },
  {
    id: "white",
    name: "Beyaz Kedi",
    streetId: "coastal",
    initialHunger: 70,
    motion: "walk",
    pos: { left: 62, bottom: 12, width: 14 },
    hazalApproach: { left: 45, bottom: 3 }
  }
];

// Çok açılı sokak keşfi sahneleri (4 sahne).
const STREET_SCENES_DATA = [
  {
    id: "istanbul",
    title: "İstanbul Sokağı",
    image: "assets/places/istanbul-street.jpg",
    catId: "black",
    hazalDefault: { left: 74, bottom: 2 }
  },
  {
    id: "bakery",
    title: "Fırın Sokağı",
    image: "assets/places/bakery-street.jpg",
    catId: "tabby",
    hazalDefault: { left: 74, bottom: 2 }
  },
  {
    id: "park",
    title: "Park Yolu",
    image: "assets/places/park-street.jpg",
    catId: "calico",
    hazalDefault: { left: 22, bottom: 2 }
  },
  {
    id: "coastal",
    title: "Sahil Sokağı",
    image: "assets/places/coastal-street.jpg",
    catId: "white",
    hazalDefault: { left: 22, bottom: 2 }
  }
];

// Çok açılı market keşfi sahneleri (5 sahne).
const MARKET_SCENES_DATA = [
  {
    id: "exterior",
    title: "Market Dış Cephe",
    image: "assets/places/market-fruit.jpg",
    prevNode: null,
    nextNode: "entrance",
    hint: "Kapıya tıklayarak markete gir."
  },
  {
    id: "entrance",
    title: "Market Girişi",
    image: "assets/places/first-step-market.jpg",
    prevNode: "exterior",
    nextNode: "aisle",
    hint: "İlerleyerek reyonlara geç."
  },
  {
    id: "aisle",
    title: "Orta Reyon",
    image: "assets/places/aisle-market.jpg",
    prevNode: "entrance",
    nextNode: "petfood",
    hint: "Kedi maması reyonuna doğru ilerle."
  },
  {
    id: "petfood",
    title: "Kedi Maması Reyonu",
    image: "assets/places/pet-food-market.jpg",
    prevNode: "aisle",
    nextNode: "checkout",
    hint: "Raflardaki mamalara tıklayıp sepete ekle, sonra kasaya git."
  },
  {
    id: "checkout",
    title: "Kasa",
    image: "assets/places/checkout-market.jpg",
    prevNode: "petfood",
    nextNode: null,
    hint: "Kasaya tıklayarak sepetteki mamaları öde."
  }
];
