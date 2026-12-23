// Curated editorial fashion photography grouped by subcategory (with graceful local fallback on frontend)
const IMG = {
  menTshirt: [
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=80',
  ],
  menShirt: [
    'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1620012253295-c15cc3e65df4?auto=format&fit=crop&w=900&q=80',
  ],
  menJeans: [
    'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1604176354204-9268737828e4?auto=format&fit=crop&w=900&q=80',
  ],
  menTrousers: [
    'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=80',
  ],
  menFormal: [
    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1617127365659-c47fa864d8bc?auto=format&fit=crop&w=900&q=80',
  ],
  menCasual: [
    'https://images.unsplash.com/photo-1516826957135-700dedea698c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1488161628813-04466f872be2?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?auto=format&fit=crop&w=900&q=80',
  ],
  menHoodie: [
    'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=80',
  ],
  menJacket: [
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1544923246-77307dd654cb?auto=format&fit=crop&w=900&q=80',
  ],
  menShorts: [
    'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1565084888279-aca607ecce0c?auto=format&fit=crop&w=900&q=80',
  ],
  menEthnic: [
    'https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=900&q=80',
  ],
  menShoes: [
    'https://images.unsplash.com/photo-1614252369475-531eba835eb1?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=900&q=80',
  ],
  menSandals: [
    'https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&w=900&q=80',
  ],
  watches: [
    'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1587836374828-4dbafa94cf0e?auto=format&fit=crop&w=900&q=80',
  ],
  wallets: [
    'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1606503825008-909a67e63c3d?auto=format&fit=crop&w=900&q=80',
  ],
  belts: [
    'https://images.unsplash.com/photo-1624222247344-550fb60583dc?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80',
  ],
  menAcc: [
    'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?auto=format&fit=crop&w=900&q=80',
  ],
  sarees: [
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=900&q=80',
  ],
  kurtis: [
    'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=900&q=80',
  ],
  dresses: [
    'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=900&q=80',
  ],
  womenTops: [
    'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=900&q=80',
  ],
  womenTshirt: [
    'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=80',
  ],
  womenJeans: [
    'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1582418702059-97ebafb35d09?auto=format&fit=crop&w=900&q=80',
  ],
  womenSkirts: [
    'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1577900232427-18219b9166a0?auto=format&fit=crop&w=900&q=80',
  ],
  womenTrousers: [
    'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=80',
  ],
  womenWestern: [
    'https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1485968579580-b6d095142e6e?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=80',
  ],
  nightwear: [
    'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=80',
  ],
  handbags: [
    'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=80',
  ],
  heels: [
    'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1518049362265-d5b2a6467637?auto=format&fit=crop&w=900&q=80',
  ],
  flats: [
    'https://images.unsplash.com/photo-1560343090-f0409e92791a?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1535043934128-cf0b28d52f95?auto=format&fit=crop&w=900&q=80',
  ],
  jewellery: [
    'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=80',
  ],
  kids: [
    'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1503944583220-79d8926ad5e2?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=900&q=80',
  ],
  footwear: [
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=900&q=80',
  ],
  beauty: [
    'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=80',
  ],
  seasonal: [
    'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=80',
  ],
};

export const CATEGORY_TREE = [
  {
    name: 'Men',
    slug: 'men',
    gender: 'men',
    description: 'Tailored menswear, heritage essentials, watches, and leather goods.',
    image: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=85',
    children: [
      { name: 'T-Shirts', slug: 'men-t-shirts' },
      { name: 'Shirts', slug: 'men-shirts' },
      { name: 'Jeans', slug: 'men-jeans' },
      { name: 'Trousers', slug: 'men-trousers' },
      { name: 'Formal Wear', slug: 'men-formal-wear' },
      { name: 'Casual Wear', slug: 'men-casual-wear' },
      { name: 'Hoodies', slug: 'men-hoodies' },
      { name: 'Jackets', slug: 'men-jackets' },
      { name: 'Shorts', slug: 'men-shorts' },
      { name: 'Ethnic Wear', slug: 'men-ethnic-wear' },
      { name: 'Shoes', slug: 'men-shoes' },
      { name: 'Sandals', slug: 'men-sandals' },
      { name: 'Watches', slug: 'men-watches' },
      { name: 'Wallets', slug: 'men-wallets' },
      { name: 'Belts', slug: 'men-belts' },
      { name: 'Accessories', slug: 'men-accessories' },
    ],
  },
  {
    name: 'Women',
    slug: 'women',
    gender: 'women',
    description: 'Contemporary silhouettes, artisanal sarees, silk dresses, and fine accessories.',
    image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85',
    children: [
      { name: 'Sarees', slug: 'women-sarees' },
      { name: 'Kurtis', slug: 'women-kurtis' },
      { name: 'Kurtas', slug: 'women-kurtas' },
      { name: 'Salwar Suits', slug: 'women-salwar-suits' },
      { name: 'Dresses', slug: 'women-dresses' },
      { name: 'Tops', slug: 'women-tops' },
      { name: 'T-Shirts', slug: 'women-t-shirts' },
      { name: 'Jeans', slug: 'women-jeans' },
      { name: 'Leggings', slug: 'women-leggings' },
      { name: 'Skirts', slug: 'women-skirts' },
      { name: 'Trousers', slug: 'women-trousers' },
      { name: 'Ethnic Wear', slug: 'women-ethnic-wear' },
      { name: 'Western Wear', slug: 'women-western-wear' },
      { name: 'Nightwear', slug: 'women-nightwear' },
      { name: 'Handbags', slug: 'women-handbags' },
      { name: 'Heels', slug: 'women-heels' },
      { name: 'Flats', slug: 'women-flats' },
      { name: 'Jewellery', slug: 'women-jewellery' },
      { name: 'Accessories', slug: 'women-accessories' },
    ],
  },
  {
    name: 'Kids Wear',
    slug: 'kids-wear',
    gender: 'kids',
    description: 'Playful, breathable organic-cotton apparel for boys and girls.',
    image: IMG.kids[0],
    children: [
      { name: 'Boys Collection', slug: 'kids-boys' },
      { name: 'Girls Collection', slug: 'kids-girls' },
      { name: 'Kids Festive', slug: 'kids-festive' },
    ],
  },
  {
    name: 'Footwear',
    slug: 'footwear',
    gender: 'unisex',
    description: 'Sculpted sneakers, travel loafers, and artisan leather footwear.',
    image: IMG.footwear[0],
    children: [
      { name: 'Sneakers', slug: 'footwear-sneakers' },
      { name: 'Loafers & Boots', slug: 'footwear-loafers-boots' },
    ],
  },
  {
    name: 'Beauty and Accessories',
    slug: 'beauty-accessories',
    gender: 'unisex',
    description: 'Signature Eau de Parfum, skincare edits, eyewear, and silk scarves.',
    image: IMG.beauty[0],
    children: [
      { name: 'Fragrances', slug: 'beauty-fragrances' },
      { name: 'Skincare & Lip Care', slug: 'beauty-skincare' },
      { name: 'Eyewear & Scarves', slug: 'beauty-eyewear-scarves' },
    ],
  },
  {
    name: 'Seasonal Collections',
    slug: 'seasonal-collections',
    gender: 'unisex',
    description: 'Limited-run winter cashmere, festive couture, and monsoon edits.',
    image: IMG.seasonal[0],
    children: [
      { name: 'Winter Luxe', slug: 'seasonal-winter' },
      { name: 'Festive Royale', slug: 'seasonal-festive' },
    ],
  },
];

// Color hex lookup
export const COLOR_HEX = {
  Black: '#111111',
  Obsidian: '#1C1C1C',
  Ivory: '#F7F3EC',
  White: '#FFFFFF',
  Beige: '#DFD3C3',
  Sand: '#CBBBA0',
  Camel: '#B78C5E',
  Gold: '#C5A059',
  Champagne: '#E8D5B5',
  Navy: '#1B2A49',
  Charcoal: '#3E4145',
  Olive: '#556046',
  Burgundy: '#6B1F2A',
  Maroon: '#781D2B',
  Emerald: '#1B5E4B',
  Rose: '#C78A8F',
  Blush: '#EBC8C4',
  Terracotta: '#B55A3E',
  Mustard: '#C99A2E',
  Indigo: '#2B3E6C',
  Slate: '#62707E',
  Tan: '#B07D56',
  Cognac: '#8F4E29',
  Brown: '#5C3B28',
  Cream: '#F5EFE6',
  Sky: '#91B4CF',
  Sage: '#8F9E8B',
  Plum: '#522C4D',
  Silver: '#C0C3C7',
};

const CLOTHING_SIZES = ['S', 'M', 'L', 'XL'];
const SHOE_SIZES = ['UK 7', 'UK 8', 'UK 9', 'UK 10'];
const WOMEN_SHOE_SIZES = ['UK 4', 'UK 5', 'UK 6', 'UK 7'];
const ONE_SIZE = ['Free Size'];
const WAIST_SIZES = ['30', '32', '34', '36'];
const KIDS_SIZES = ['4-5Y', '6-7Y', '8-9Y', '10-12Y'];

// Format: [catSlug, subSlug, gender, name, brand, origPrice, sellPrice, vendorIdx, sizes, colors, imgArr, description]
const RAW_PRODUCTS = [
  // ===================== MEN (48 products across all 16 subcategories) =====================
  ['men', 'men-t-shirts', 'men', 'Pima Cotton Supima Crew Tee', 'Aurelia Mens', 1499, 999, 0, CLOTHING_SIZES, ['Black', 'Ivory', 'Olive'], IMG.menTshirt, 'Ultra-soft long-staple Pima cotton crew neck tee with reinforced collar and tailored drape.'],
  ['men', 'men-t-shirts', 'men', 'Mercerised Polo Collar T-Shirt', 'Savile Loom', 2499, 1799, 0, CLOTHING_SIZES, ['Navy', 'Beige', 'Charcoal'], IMG.menTshirt, 'Breathable pique knit polo elevated with mother-of-pearl buttons and a subtle matte sheen.'],
  ['men', 'men-t-shirts', 'men', 'Heavyweight Oversized Box Tee', 'Noir Atelier', 1899, 1299, 1, CLOTHING_SIZES, ['Cream', 'Black', 'Slate'], IMG.menTshirt, '260 GSM combed cotton jersey designed in a structured relaxed silhouette for modern layering.'],

  ['men', 'men-shirts', 'men', 'Egyptian Cotton Oxford Shirt', 'Savile Loom', 3499, 2499, 0, CLOTHING_SIZES, ['White', 'Sky', 'Sand'], IMG.menShirt, 'Crisp woven oxford dress shirt with single-needle tailoring and sculpted spread collar.'],
  ['men', 'men-shirts', 'men', 'Belgian Linen Resort Shirt', 'Aurelia Mens', 3999, 2899, 0, CLOTHING_SIZES, ['Ivory', 'Olive', 'Camel'], IMG.menShirt, 'Garment-washed pure linen shirt offering effortless breathability from sunlit brunches to coastal evenings.'],
  ['men', 'men-shirts', 'men', 'Satin-Finish Evening Twill Shirt', 'Noir Atelier', 4299, 3199, 1, CLOTHING_SIZES, ['Black', 'Burgundy', 'Navy'], IMG.menShirt, 'Sleek micro-twill shirt with concealed placket engineered for dinner jackets and black-tie edits.'],

  ['men', 'men-jeans', 'men', 'Selvedge Slim Tapered Jeans', 'Noir Atelier', 4999, 3499, 1, WAIST_SIZES, ['Indigo', 'Black'], IMG.menJeans, '13 oz Japanese-inspired raw comfort denim with tonal chain-stitching and antique brass hardware.'],
  ['men', 'men-jeans', 'men', 'Vintage Wash Straight Denim', 'Savile Loom', 4299, 2999, 0, WAIST_SIZES, ['Slate', 'Indigo'], IMG.menJeans, 'Classic mid-rise straight jeans stone-washed for broken-in softness and everyday structure.'],
  ['men', 'men-jeans', 'men', 'Charcoal Stretch Skinny Jeans', 'Aurelia Mens', 3799, 2599, 0, WAIST_SIZES, ['Charcoal', 'Black'], IMG.menJeans, 'Form-flattering stretch cotton denim retaining crisp shape recovery through all-day wear.'],

  ['men', 'men-trousers', 'men', 'Pleated Wool-Blend Trousers', 'Savile Loom', 5499, 3999, 0, WAIST_SIZES, ['Charcoal', 'Beige', 'Black'], IMG.menTrousers, 'Double-pleated tailored trousers crafted with a fluid high-twist drape and side adjuster tabs.'],
  ['men', 'men-trousers', 'men', 'Stretch Twill Signature Chinos', 'Aurelia Mens', 3299, 2299, 0, WAIST_SIZES, ['Sand', 'Olive', 'Navy'], IMG.menTrousers, 'Peached organic cotton chinos finished with clean welt pockets and smart tapered hem.'],
  ['men', 'men-trousers', 'men', 'Drawstring Linen Lounge Trousers', 'Noir Atelier', 3699, 2699, 1, WAIST_SIZES, ['Cream', 'Camel', 'Black'], IMG.menTrousers, 'Refined resort tailoring with internal braided drawstring for seamless day-to-evening comfort.'],

  ['men', 'men-formal-wear', 'men', 'Italian Wool Double-Breasted Suit', 'Savile Loom', 18999, 13999, 0, CLOTHING_SIZES, ['Black', 'Charcoal', 'Navy'], IMG.menFormal, 'Half-canvas tailored two-piece suit with peak lapels, horn buttons, and Bemberg silk lining.'],
  ['men', 'men-formal-wear', 'men', 'Structured Champagne Tuxedo Blazer', 'Noir Atelier', 12499, 8999, 1, CLOTHING_SIZES, ['Black', 'Ivory'], IMG.menFormal, 'Contemporary dinner jacket accented with satin shawl lapels and razor-sharp shoulder line.'],
  ['men', 'men-formal-wear', 'men', 'Herringbone Formal Waistcoat Set', 'Savile Loom', 6999, 4999, 0, CLOTHING_SIZES, ['Charcoal', 'Beige'], IMG.menFormal, 'Five-button textured waistcoat tailored to layer effortlessly under suits or crisp dress shirts.'],

  ['men', 'men-casual-wear', 'men', 'Knit Camp-Collar Co-Ord Set', 'Noir Atelier', 4599, 3299, 1, CLOTHING_SIZES, ['Beige', 'Black', 'Olive'], IMG.menCasual, 'Open-weave breathable cotton shirt and relaxed trouser duo curated for modern weekend dressing.'],
  ['men', 'men-casual-wear', 'men', 'Suede-Trimmed Overshirt Shacket', 'Aurelia Mens', 4199, 2999, 0, CLOTHING_SIZES, ['Camel', 'Charcoal', 'Sage'], IMG.menCasual, 'Brushed cotton twill overshirt designed to bridge light knitwear and tailored outerwear.'],
  ['men', 'men-casual-wear', 'men', 'Textured Waffle Knit Pullover', 'Savile Loom', 2999, 2099, 0, CLOTHING_SIZES, ['Cream', 'Navy', 'Terracotta'], IMG.menCasual, 'Thermal-inspired honeycomb knit sweater offering soft warmth with sleek ribbed cuffs.'],

  ['men', 'men-hoodies', 'men', 'Brushed Fleece Atelier Hoodie', 'Noir Atelier', 3699, 2499, 1, CLOTHING_SIZES, ['Black', 'Beige', 'Charcoal'], IMG.menHoodie, '420 GSM French terry hoodie with double-layered hood, matte aglets, and refined drop shoulder.'],
  ['men', 'men-hoodies', 'men', 'Half-Zip Funnel Sweatshirt', 'Aurelia Mens', 3299, 2299, 0, CLOTHING_SIZES, ['Cream', 'Olive', 'Navy'], IMG.menHoodie, 'Minimalist tonal half-zip finished with brushed gold zipper pull and soft loopback interior.'],
  ['men', 'men-hoodies', 'men', 'Acid-Wash Vintage Hoodie', 'Noir Atelier', 3899, 2699, 1, CLOTHING_SIZES, ['Charcoal', 'Slate'], IMG.menHoodie, 'Individually garment-dyed pullover with lived-in patina and structured kangaroo pocket.'],

  ['men', 'men-jackets', 'men', 'Full-Grain Lambskin Biker Jacket', 'Noir Atelier', 14999, 10999, 1, CLOTHING_SIZES, ['Black', 'Brown'], IMG.menJacket, 'Supple ethically sourced leather moto jacket fitted with brushed gunmetal hardware and quilted lining.'],
  ['men', 'men-jackets', 'men', 'Water-Repellent Suede Bomber', 'Savile Loom', 7999, 5699, 0, CLOTHING_SIZES, ['Camel', 'Olive', 'Black'], IMG.menJacket, 'Elevated blouson silhouette blending matte micro-suede shell with ribbed cashmere-touch collar.'],
  ['men', 'men-jackets', 'men', 'Quilted Heritage Field Jacket', 'Aurelia Mens', 6499, 4499, 0, CLOTHING_SIZES, ['Olive', 'Navy', 'Sand'], IMG.menJacket, 'Utility-inspired four-pocket outer layer insulated for crisp mornings and effortless city travel.'],

  ['men', 'men-shorts', 'men', 'Tailored Cotton Chino Shorts', 'Aurelia Mens', 2199, 1499, 0, WAIST_SIZES, ['Beige', 'Navy', 'Olive'], IMG.menShorts, '7-inch inseam stretch twill shorts cut cleanly for refined warm-weather versatility.'],
  ['men', 'men-shorts', 'men', 'Pure Linen Drawcord Shorts', 'Savile Loom', 2499, 1699, 0, WAIST_SIZES, ['Ivory', 'Black', 'Sand'], IMG.menShorts, 'Airy European linen shorts finished with side seam pockets and tortoiseshell button trim.'],
  ['men', 'men-shorts', 'men', 'French Terry Lounge Shorts', 'Noir Atelier', 1799, 1199, 1, CLOTHING_SIZES, ['Charcoal', 'Black', 'Cream'], IMG.menShorts, 'Heavyweight cotton fleece shorts designed with clean pintuck seams and minimalist aesthetic.'],

  ['men', 'men-ethnic-wear', 'men', 'Royal Silk Embroidered Sherwani', 'Zari Heritage', 22999, 16999, 2, CLOTHING_SIZES, ['Ivory', 'Gold', 'Black'], IMG.menEthnic, 'Hand-worked zardosi motifs on raw mulberry silk tailored with structured mandarin collar and churidar.'],
  ['men', 'men-ethnic-wear', 'men', 'Handloom Kurta Pajama Set', 'Zari Heritage', 5499, 3999, 2, CLOTHING_SIZES, ['Cream', 'Mustard', 'Emerald'], IMG.menEthnic, 'Artisan cotton-silk festive kurta paired with crisp ivory tapered pajamas for weddings and celebrations.'],
  ['men', 'men-ethnic-wear', 'men', 'Velvet Trim Bandhgala Jacket', 'Zari Heritage', 11499, 8499, 2, CLOTHING_SIZES, ['Navy', 'Maroon', 'Black'], IMG.menEthnic, 'Regal Jodhpuri jacket featuring sculpted antique-gold buttons and satin pocket square.'],

  ['men', 'men-shoes', 'men', 'Hand-Burnished Oxford Dress Shoes', 'Savile Loom', 7499, 5299, 0, SHOE_SIZES, ['Black', 'Cognac', 'Brown'], IMG.menShoes, 'Goodyear-welted calfskin leather oxfords with cushioned arch support and mirror-polished toe cap.'],
  ['men', 'men-shoes', 'men', 'Minimalist Nappa Leather Sneakers', 'Noir Atelier', 5999, 4199, 1, SHOE_SIZES, ['White', 'Black', 'Beige'], IMG.menShoes, 'Architectural low-top sneakers crafted from full-grain leather atop tonal stitched cupsoles.'],
  ['men', 'men-shoes', 'men', 'Suede Penny Loafers', 'Aurelia Mens', 6499, 4699, 0, SHOE_SIZES, ['Tan', 'Navy', 'Brown'], IMG.menShoes, 'Unlined Italian-style driving loafers featuring flexible rubber pebble sole for effortless stride.'],

  ['men', 'men-sandals', 'men', 'Woven Leather Fisherman Sandals', 'Aurelia Mens', 3499, 2499, 0, SHOE_SIZES, ['Brown', 'Black', 'Tan'], IMG.menSandals, 'Hand-braided genuine leather straps contoured onto ergonomic memory-foam footbeds.'],
  ['men', 'men-sandals', 'men', 'Classic Heritage Leather Kolhapuris', 'Zari Heritage', 2899, 1999, 2, SHOE_SIZES, ['Tan', 'Gold', 'Brown'], IMG.menSandals, 'Artisan-stitched festive sandals crafted with supple cushioned soles for ethnic pairings.'],
  ['men', 'men-sandals', 'men', 'Minimalist Cross-Strap Slides', 'Noir Atelier', 2599, 1799, 1, SHOE_SIZES, ['Black', 'Olive', 'Sand'], IMG.menSandals, 'Matte calf-leather slides set on molded lightweight EVA outsoles for summer leisure.'],

  ['men', 'men-watches', 'men', 'Aurelius Gold-Bezel Chronograph', 'Noir Atelier', 12999, 9499, 1, ONE_SIZE, ['Gold', 'Black', 'Silver'], IMG.watches, 'Sapphire-crystal Japanese quartz chronograph housed in brushed 316L stainless steel with sunray dial.'],
  ['men', 'men-watches', 'men', 'Minimalist Dress Automatic Watch', 'Savile Loom', 16499, 12499, 0, ONE_SIZE, ['Silver', 'Champagne'], IMG.watches, 'Exhibition caseback automatic timepiece accented with Roman markers and Italian leather strap.'],
  ['men', 'men-watches', 'men', 'Obsidian Mesh Quartz Watch', 'Aurelia Mens', 8999, 6499, 0, ONE_SIZE, ['Black', 'Gold'], IMG.watches, 'Ultra-slim 6mm case paired with adjustable Milanese steel bracelet and 5 ATM water resistance.'],

  ['men', 'men-wallets', 'men', 'RFID Full-Grain Bifold Wallet', 'Savile Loom', 2499, 1699, 0, ONE_SIZE, ['Black', 'Cognac', 'Brown'], IMG.wallets, 'Vegetable-tanned leather bifold engineered with 8 card slots, concealed coin pocket, and RFID shield.'],
  ['men', 'men-wallets', 'men', 'Slim Carbon-Edge Card Holder', 'Noir Atelier', 1799, 1199, 1, ONE_SIZE, ['Black', 'Tan', 'Navy'], IMG.wallets, 'Pocket-tailored architectural card sleeve holding up to 6 cards and folded bills effortlessly.'],
  ['men', 'men-wallets', 'men', 'Executive Travel Passport Wallet', 'Aurelia Mens', 3299, 2299, 0, ONE_SIZE, ['Brown', 'Black'], IMG.wallets, 'Zip-around leather organizer housing boarding passes, dual passports, cards, and pen loop.'],

  ['men', 'men-belts', 'men', 'Reversible Gold-Buckle Dress Belt', 'Savile Loom', 2799, 1899, 0, WAIST_SIZES, ['Black', 'Brown'], IMG.belts, 'Rotating champagne-gold pin buckle paired with dual-side full-grain black and espresso strap.'],
  ['men', 'men-belts', 'men', 'Braided Italian Leather Casual Belt', 'Aurelia Mens', 2499, 1699, 0, WAIST_SIZES, ['Tan', 'Navy', 'Black'], IMG.belts, 'Supple hand-woven belt allowing custom fit adjustment across denim and relaxed linen chinos.'],
  ['men', 'men-belts', 'men', 'Matte Suede Minimalist Belt', 'Noir Atelier', 2699, 1899, 1, WAIST_SIZES, ['Camel', 'Charcoal'], IMG.belts, 'Soft calfskin suede belt finished with understated brushed nickel rectangular buckle.'],

  ['men', 'men-accessories', 'men', 'Polarized Tortoiseshell Sunglasses', 'Noir Atelier', 3999, 2799, 1, ONE_SIZE, ['Black', 'Brown', 'Gold'], IMG.menAcc, 'Acetate frame sunglasses fitted with UV400 anti-glare CR-39 lenses and custom hinge rivets.'],
  ['men', 'men-accessories', 'men', 'Jacquard Silk Tie & Pocket Square', 'Savile Loom', 2999, 2099, 0, ONE_SIZE, ['Navy', 'Burgundy', 'Gold'], IMG.menAcc, '100% pure woven mulberry silk gift box featuring coordinated tie, pocket square, and cufflinks.'],
  ['men', 'men-accessories', 'men', 'Sterling Braided Leather Cuff', 'Aurelia Mens', 1999, 1399, 0, ONE_SIZE, ['Black', 'Cognac'], IMG.menAcc, 'Magnetic brushed-steel clasp bracelet woven from supple saddle leather for subtle wrist detail.'],

  // ===================== WOMEN (57 products across all 19 subcategories) =====================
  ['women', 'women-sarees', 'women', 'Ivory & Gold Banarasi Silk Saree', 'Zari Heritage', 18999, 13999, 2, ONE_SIZE, ['Ivory', 'Gold', 'Maroon'], IMG.sarees, 'Handwoven pure katan Banarasi saree enriched with antique zari floral jaal and tassel pallu.'],
  ['women', 'women-sarees', 'women', 'Emerald Organza Embroidered Saree', 'Zari Heritage', 11499, 8299, 2, ONE_SIZE, ['Emerald', 'Rose', 'Champagne'], IMG.sarees, 'Weightless silk-organza drape finished with scalloped pearl border and matching unstitched blouse.'],
  ['women', 'women-sarees', 'women', 'Midnight Sequin Cocktail Saree', 'Atelier Noir Femme', 13999, 9999, 1, ONE_SIZE, ['Black', 'Plum', 'Silver'], IMG.sarees, 'Contemporary pre-pleated satin-georgette saree embellished with tonal micro-sequins for evening galas.'],

  ['women', 'women-kurtis', 'women', 'Chanderi Embroidered Straight Kurti', 'Zari Heritage', 2899, 1999, 2, CLOTHING_SIZES, ['Ivory', 'Blush', 'Sage'], IMG.kurtis, 'Luminous Chanderi blend kurti detailed with delicate resham embroidery and fine pintuck cuffs.'],
  ['women', 'women-kurtis', 'women', 'Block-Print Cotton A-Line Kurti', 'Zari Heritage', 2199, 1499, 2, CLOTHING_SIZES, ['Mustard', 'Indigo', 'Terracotta'], IMG.kurtis, 'Artisan hand-block printed breathable cotton silhouette tailored with handy side pockets.'],
  ['women', 'women-kurtis', 'women', 'Chikankari Pastel Festive Kurti', 'Atelier Noir Femme', 3499, 2499, 1, CLOTHING_SIZES, ['Cream', 'Rose', 'Sky'], IMG.kurtis, 'Authentic Lucknowi-inspired shadow embroidery crafted across airy sheer mulmul cotton.'],

  ['women', 'women-kurtas', 'women', 'Silk Blend Anarkali Kurta Set', 'Zari Heritage', 6499, 4699, 2, CLOTHING_SIZES, ['Maroon', 'Emerald', 'Champagne'], IMG.kurtis, 'Floor-sweeping flared Anarkali paired with organza dupatta and tapered zari-hem trousers.'],
  ['women', 'women-kurtas', 'women', 'Minimalist Linen Straight Kurta', 'Atelier Noir Femme', 3999, 2799, 1, CLOTHING_SIZES, ['Beige', 'Black', 'White'], IMG.kurtas || IMG.kurtis, 'Modern architectural straight kurta featuring concealed button placket and relaxed side slits.'],
  ['women', 'women-kurtas', 'women', 'Gota Patti Sharara Kurta Set', 'Zari Heritage', 7299, 5199, 2, CLOTHING_SIZES, ['Gold', 'Blush', 'Plum'], IMG.sarees, 'Celebration-ready short peplum kurta styled with wide flared sharara and scalloped odhani.'],

  ['women', 'women-salwar-suits', 'women', 'Velvet Zari Punjabi Salwar Suit', 'Zari Heritage', 9999, 7299, 2, CLOTHING_SIZES, ['Burgundy', 'Emerald', 'Navy'], IMG.sarees, 'Rich micro-velvet festive suit elevated with fine antique zari neck embroidery and sheer dupatta.'],
  ['women', 'women-salwar-suits', 'women', 'Paithani Border Silk Suit Set', 'Zari Heritage', 8499, 5999, 2, CLOTHING_SIZES, ['Mustard', 'Maroon', 'Cream'], IMG.kurtis, 'Three-piece silk suit showcasing traditional peacock motif border and lustrous silk weave.'],
  ['women', 'women-salwar-suits', 'women', 'Ivory Cotton Palazzo Suit Set', 'Atelier Noir Femme', 4599, 3299, 1, CLOTHING_SIZES, ['Ivory', 'Sage', 'Rose'], IMG.kurtis, 'Breezy embroidered cotton kurta partnered with wide-leg lace-hem palazzos and chiffon dupatta.'],

  ['women', 'women-dresses', 'women', 'Champagne Bias-Cut Silk Slip Dress', 'Atelier Noir Femme', 6999, 4999, 1, CLOTHING_SIZES, ['Champagne', 'Black', 'Emerald'], IMG.dresses, 'Fluid pure mulberry satin midi dress sculpted on the bias with delicate adjustable cowl neckline.'],
  ['women', 'women-dresses', 'women', 'Pleated Ivory Garden Midi Dress', 'Maison Belle', 5499, 3899, 0, CLOTHING_SIZES, ['Ivory', 'Blush', 'Sky'], IMG.dresses, 'Sun-lit belted shirt dress finished with knife-pleated skirt and pearl-core buttons.'],
  ['women', 'women-dresses', 'women', 'Sculpted Velvet Evening Maxi', 'Atelier Noir Femme', 8499, 5999, 1, CLOTHING_SIZES, ['Black', 'Burgundy', 'Plum'], IMG.dresses, 'Statement off-shoulder velvet column gown tailored with graceful thigh-high side slit.'],

  ['women', 'women-tops', 'women', 'Draped Mulberry Silk Blouse', 'Maison Belle', 3699, 2599, 0, CLOTHING_SIZES, ['Ivory', 'Black', 'Rose'], IMG.womenTops, 'Lustrous satin-silk office-to-evening blouse finished with French seams and pleated cuffs.'],
  ['women', 'women-tops', 'women', 'Smocked Linen Peplum Top', 'Maison Belle', 2499, 1699, 0, CLOTHING_SIZES, ['Beige', 'White', 'Sage'], IMG.womenTops, 'Romantic square-neck summer top tailored with breathable organic flax linen.'],
  ['women', 'women-tops', 'women', 'Asymmetric One-Shoulder Knit Top', 'Atelier Noir Femme', 2899, 1999, 1, CLOTHING_SIZES, ['Black', 'Cream', 'Gold'], IMG.womenTops, 'Ribbed metallic-threaded jersey top designed to pair effortlessly with high-waist trousers.'],

  ['women', 'women-t-shirts', 'women', 'Essential Supima V-Neck Tee', 'Maison Belle', 1499, 999, 0, CLOTHING_SIZES, ['White', 'Black', 'Blush'], IMG.womenTshirt, 'Silky-smooth everyday cotton tee cut with softly curved hem and feminine tailored fit.'],
  ['women', 'women-t-shirts', 'women', 'Cropped Organic Ribbed Tee', 'Atelier Noir Femme', 1699, 1149, 1, CLOTHING_SIZES, ['Beige', 'Charcoal', 'Sage'], IMG.womenTshirt, 'Fine ribbed knit crew tee styled slightly cropped to balance wide-leg denim and skirts.'],
  ['women', 'women-t-shirts', 'women', 'Relaxed Boyfriend Graphic Tee', 'Maison Belle', 1799, 1249, 0, CLOTHING_SIZES, ['Cream', 'Black'], IMG.womenTshirt, 'Washed cotton tee stamped with minimalist Parisian linework in tonal metallic foil.'],

  ['women', 'women-jeans', 'women', 'High-Rise Wide-Leg Ecru Jeans', 'Maison Belle', 4499, 3199, 0, WAIST_SIZES, ['Cream', 'Indigo', 'Black'], IMG.womenJeans, 'Elongating 12-inch high-rise wide silhouette spun from soft rigid-look sustainable cotton denim.'],
  ['women', 'women-jeans', 'women', 'Sculpting Straight Ankle Jeans', 'Atelier Noir Femme', 4199, 2899, 1, WAIST_SIZES, ['Indigo', 'Slate'], IMG.womenJeans, 'Contouring stretch denim cropped cleanly at the ankle to showcase heels or minimalist flats.'],
  ['women', 'women-jeans', 'women', 'Vintage Flared Noir Denim', 'Maison Belle', 4699, 3299, 0, WAIST_SIZES, ['Black', 'Indigo'], IMG.womenJeans, '70s-inspired slim-to-flare jeans tailored with lengthening front seam pressing.'],

  ['women', 'women-leggings', 'women', 'Four-Way Stretch Luxe Leggings', 'Maison Belle', 1999, 1399, 0, CLOTHING_SIZES, ['Black', 'Charcoal', 'Olive'], IMG.womenTrousers, 'Buttery-soft brushed nylon compression leggings with smooth high waistband and hidden key pocket.'],
  ['women', 'women-leggings', 'women', 'Cotton Lycra Churidar Leggings', 'Zari Heritage', 1199, 799, 2, CLOTHING_SIZES, ['Ivory', 'Gold', 'Maroon', 'Black'], IMG.womenTrousers, 'Ankle-length combed cotton stretch leggings dyed to coordinate seamlessly with ethnic kurtis.'],
  ['women', 'women-leggings', 'women', 'Faux-Leather Sleek Leggings', 'Atelier Noir Femme', 2899, 1999, 1, CLOTHING_SIZES, ['Black', 'Brown'], IMG.womenTrousers, 'Matte lambskin-effect fitted leggings lined in soft fleece for bold evening styling.'],

  ['women', 'women-skirts', 'women', 'Satin Bias Midi Slip Skirt', 'Maison Belle', 3499, 2499, 0, CLOTHING_SIZES, ['Champagne', 'Black', 'Emerald'], IMG.womenSkirts, 'Fluid sheen midi skirt engineered with invisible elastic waist for effortless movement.'],
  ['women', 'women-skirts', 'women', 'Sunburst Pleated Tulle Skirt', 'Atelier Noir Femme', 3999, 2799, 1, CLOTHING_SIZES, ['Blush', 'Cream', 'Plum'], IMG.womenSkirts, 'Accordion-pleated layered skirt cinched cleanly with a satin gold-tipped ribbon waist.'],
  ['women', 'women-skirts', 'women', 'Tailored Tweed Mini Skirt', 'Maison Belle', 3299, 2299, 0, CLOTHING_SIZES, ['Beige', 'Black'], IMG.womenSkirts, 'Boucle heritage mini accented with braided edge trim and antique gold crest buttons.'],

  ['women', 'women-trousers', 'women', 'Wide-Leg Tailored Palazzo Pants', 'Maison Belle', 3999, 2799, 0, CLOTHING_SIZES, ['Beige', 'Black', 'Ivory'], IMG.womenTrousers, 'High-waisted pleated power trousers cut in fluid crepe suiting that drapes flawlessly.'],
  ['women', 'women-trousers', 'women', 'Cigarette Ankle Formal Trousers', 'Atelier Noir Femme', 3599, 2499, 1, CLOTHING_SIZES, ['Charcoal', 'Navy', 'Cream'], IMG.womenTrousers, 'Crisp tailored slim trousers with pressed center crease built for executive polish.'],
  ['women', 'women-trousers', 'women', 'Belted Paperbag Linen Pants', 'Maison Belle', 3299, 2299, 0, CLOTHING_SIZES, ['Camel', 'Sage', 'White'], IMG.womenTrousers, 'Relaxed belted resort trousers pairing soft crinkled linen with chic tapered cuff.'],

  ['women', 'women-ethnic-wear', 'women', 'Bridal Mirror-Work Lehenga Choli', 'Zari Heritage', 28999, 21499, 2, CLOTHING_SIZES, ['Maroon', 'Gold', 'Blush'], IMG.sarees, 'Opulent 16-kali lehenga crafted with hand-sewn mirror embroidery, velvet blouse, and net dupatta.'],
  ['women', 'women-ethnic-wear', 'women', 'Brocade Festive Cape Jacket Set', 'Zari Heritage', 10999, 7999, 2, CLOTHING_SIZES, ['Gold', 'Emerald', 'Black'], IMG.kurtis, 'Contemporary Indo-western trio featuring embroidered crop top, draped pants, and woven brocade cape.'],
  ['women', 'women-ethnic-wear', 'women', 'Bandhani Silk Dupatta Ensemble', 'Zari Heritage', 7499, 5299, 2, CLOTHING_SIZES, ['Terracotta', 'Mustard', 'Navy'], IMG.sarees, 'Heritage tie-dye silk dupatta paired with rich solid modal-silk kurta and straight pants.'],

  ['women', 'women-western-wear', 'women', 'Double-Breasted Boucle Blazer', 'Atelier Noir Femme', 8999, 6499, 1, CLOTHING_SIZES, ['Ivory', 'Black', 'Camel'], IMG.womenWestern, 'Parisian-tailored structured blazer highlighted with textured gold-rim buttons and silky lining.'],
  ['women', 'women-western-wear', 'women', 'Satin Wrap Jumpsuit', 'Maison Belle', 5999, 4199, 0, CLOTHING_SIZES, ['Black', 'Emerald', 'Rose'], IMG.womenWestern, 'Full-length wide-leg jumpsuit with cinched waist tie delivering sleek one-piece elegance.'],
  ['women', 'women-western-wear', 'women', 'Belted Trench Coat Dress', 'Atelier Noir Femme', 9499, 6899, 1, CLOTHING_SIZES, ['Beige', 'Black', 'Olive'], IMG.womenWestern, 'Iconic water-repellent cotton gabardine trench tailored with horn buttons and storm flap.'],

  ['women', 'women-nightwear', 'women', 'Pure Silk Piped Pajama Set', 'Maison Belle', 4499, 3199, 0, CLOTHING_SIZES, ['Champagne', 'Blush', 'Black'], IMG.nightwear, 'Two-piece button-down satin sleepwear set framed with contrast ivory piping and gift pouch.'],
  ['women', 'women-nightwear', 'women', 'Organic Modal Kimono Robe', 'Atelier Noir Femme', 3299, 2299, 1, CLOTHING_SIZES, ['Cream', 'Sage', 'Plum'], IMG.nightwear, 'Feather-soft breathable modal dressing gown accented with wide satin sleeves and waist tie.'],
  ['women', 'women-nightwear', 'women', 'Lace-Trim Chemise Nightdress', 'Maison Belle', 2599, 1799, 0, CLOTHING_SIZES, ['Rose', 'Ivory', 'Black'], IMG.nightwear, 'Delicate scalloped Chantilly-style lace slip dress woven from cooling bamboo-silk jersey.'],

  ['women', 'women-handbags', 'women', 'Quilted Leather Chain Tote', 'Atelier Noir Femme', 7999, 5699, 1, ONE_SIZE, ['Black', 'Beige', 'Burgundy'], IMG.handbags, 'Structured diamond-quilted calfskin tote completed with braided gold chain straps and satin compartments.'],
  ['women', 'women-handbags', 'women', 'Saddle Crossbody Mini Bag', 'Maison Belle', 5499, 3899, 0, ONE_SIZE, ['Tan', 'Cream', 'Black'], IMG.handbags, 'Equestrian-inspired curved leather crossbody secured by signature magnetic gold clasp.'],
  ['women', 'women-handbags', 'women', 'Pearl-Embellished Evening Clutch', 'Zari Heritage', 3999, 2799, 2, ONE_SIZE, ['Gold', 'Ivory', 'Silver'], IMG.handbags, 'Hand-beaded bridal box clutch outfitted with detachable antique gold sling chain.'],

  ['women', 'women-heels', 'women', 'Metallic Gold Strappy Stilettos', 'Atelier Noir Femme', 4999, 3499, 1, WOMEN_SHOE_SIZES, ['Gold', 'Black', 'Champagne'], IMG.heels, 'Delicate 3.5-inch ankle-strap sandals padded with cushioned leather insoles for gala comfort.'],
  ['women', 'women-heels', 'women', 'Pointed-Toe Suede Court Pumps', 'Maison Belle', 5299, 3699, 0, WOMEN_SHOE_SIZES, ['Beige', 'Black', 'Burgundy'], IMG.heels, 'Timeless architectural stiletto pumps carved to elongate silhouettes from boardroom to cocktail bar.'],
  ['women', 'women-heels', 'women', 'Crystal Block-Heel Festive Mules', 'Zari Heritage', 4499, 3199, 2, WOMEN_SHOE_SIZES, ['Ivory', 'Gold', 'Rose'], IMG.heels, 'Sculptural 2.5-inch block heels wrapped in satin and accented with luminous crystal buckles.'],

  ['women', 'women-flats', 'women', 'Gold-Bit Leather Ballet Flats', 'Maison Belle', 3499, 2499, 0, WOMEN_SHOE_SIZES, ['Beige', 'Black', 'Tan'], IMG.flats, 'Supple lamb-touch ballerina flats crafted with cushioned heel collars and flexible soles.'],
  ['women', 'women-flats', 'women', 'Embroidered Velvet Juttis', 'Zari Heritage', 2899, 1999, 2, WOMEN_SHOE_SIZES, ['Maroon', 'Gold', 'Ivory'], IMG.flats, 'Double-cushioned artisan mojari flats adorned with intricate dabka and pearl stitchwork.'],
  ['women', 'women-flats', 'women', 'Minimalist Braided Resort Slides', 'Atelier Noir Femme', 2799, 1899, 1, WOMEN_SHOE_SIZES, ['Cream', 'Camel', 'Black'], IMG.flats, 'Easy slip-on woven leather sandals finished on padded tonal leather footbeds.'],

  ['women', 'women-jewellery', 'women', 'Kundan & Pearl Bridal Choker Set', 'Zari Heritage', 8999, 6499, 2, ONE_SIZE, ['Gold', 'Ivory'], IMG.jewellery, 'Handcrafted 22k gold-plated heritage necklace paired with matching jhumka drops and maang tikka.'],
  ['women', 'women-jewellery', 'women', '18K Vermeil Layered Herringbone Chain', 'Atelier Noir Femme', 3499, 2499, 1, ONE_SIZE, ['Gold', 'Silver'], IMG.jewellery, 'Tarnish-resistant sculpted liquid-gold snake necklace designed for effortless minimalist stacking.'],
  ['women', 'women-jewellery', 'women', 'Freshwater Pearl Drop Earrings', 'Maison Belle', 2999, 2099, 0, ONE_SIZE, ['Gold', 'Cream'], IMG.jewellery, 'Baroque natural pearl pendants suspended from hypoallergenic hammered gold hoops.'],

  ['women', 'women-accessories', 'women', 'Printed Mulberry Silk Scarf', 'Maison Belle', 2999, 2099, 0, ONE_SIZE, ['Champagne', 'Black', 'Rose'], IMG.womenWestern, 'Hand-rolled edge 90x90 cm twill scarf styled for neck, hair, or signature tote accents.'],
  ['women', 'women-accessories', 'women', 'Cat-Eye Acetate Sunglasses', 'Atelier Noir Femme', 3799, 2699, 1, ONE_SIZE, ['Black', 'Brown', 'Gold'], IMG.menAcc, 'Dramatic Italian-acetate cat-eye frame delivering UV400 protection and gold temple logos.'],
  ['women', 'women-accessories', 'women', 'Velvet Pearl Hairband & Barrette Set', 'Zari Heritage', 1899, 1299, 2, ONE_SIZE, ['Ivory', 'Black', 'Maroon'], IMG.jewellery, 'Editorial satin-lined headband accompanied by two luminous crystal-trimmed snap barrettes.'],

  // ===================== ADDITIONAL CATEGORIES (21 products) =====================
  // Kids Wear (6)
  ['kids-wear', 'kids-boys', 'kids', 'Organic Cotton Oxford Boys Shirt', 'Aurelia Mens', 1899, 1299, 0, KIDS_SIZES, ['White', 'Sky', 'Beige'], IMG.kids, 'Breathable soft-washed smart shirt crafted from hypoallergenic GOTS-certified organic cotton.'],
  ['kids-wear', 'kids-boys', 'kids', 'Junior Tailored Chino & Tee Set', 'Savile Loom', 2499, 1799, 0, KIDS_SIZES, ['Olive', 'Navy', 'Sand'], IMG.kids, 'Ready-to-wear weekend duo combining striped jersey tee with soft stretch-waist chinos.'],
  ['kids-wear', 'kids-girls', 'kids', 'Smocked Linen Floral Sundress', 'Maison Belle', 2299, 1599, 0, KIDS_SIZES, ['Blush', 'Cream', 'Sky'], IMG.kids, 'Twirl-worthy pleated summer frock tailored with gentle cotton lining and tie shoulders.'],
  ['kids-wear', 'kids-girls', 'kids', 'Pastel Tulle Party Ballerina Dress', 'Atelier Noir Femme', 3499, 2499, 1, KIDS_SIZES, ['Ivory', 'Rose', 'Gold'], IMG.kids, 'Sparkling layered tulle occasion dress completed with soft satin bow waistband.'],
  ['kids-wear', 'kids-festive', 'kids', 'Boys Silk Kurta & Nehru Jacket', 'Zari Heritage', 3999, 2899, 2, KIDS_SIZES, ['Gold', 'Emerald', 'Navy'], IMG.kids, 'Festive three-piece heritage ensemble crafted with breathable soft cotton lining for kids.'],
  ['kids-wear', 'kids-festive', 'kids', 'Girls Embroidered Lehenga Set', 'Zari Heritage', 4499, 3199, 2, KIDS_SIZES, ['Maroon', 'Blush', 'Mustard'], IMG.kids, 'Lightweight mirror-work festive lehenga engineered with comfy elastic waist and net dupatta.'],

  // Footwear (4)
  ['footwear', 'footwear-sneakers', 'unisex', 'Court Classic Suede Sneakers', 'Noir Atelier', 6499, 4499, 1, SHOE_SIZES, ['Cream', 'Black', 'Olive'], IMG.footwear, 'Unisex retro-modern cupsole trainers pairing soft suede overlays with memory foam footbed.'],
  ['footwear', 'footwear-sneakers', 'unisex', 'Aero-Knit Runner Trainers', 'Aurelia Mens', 5499, 3799, 0, SHOE_SIZES, ['Black', 'White', 'Slate'], IMG.footwear, 'Ultra-light breathable knit athletic sneakers engineered for urban commuting and travel.'],
  ['footwear', 'footwear-loafers-boots', 'unisex', 'Chelsea Calfskin Ankle Boots', 'Noir Atelier', 8499, 5999, 1, SHOE_SIZES, ['Black', 'Brown', 'Tan'], IMG.footwear, 'Goodyear-inspired weatherproof pull-on Chelsea boots fitted with sleek elastic gussets.'],
  ['footwear', 'footwear-loafers-boots', 'unisex', 'Tassel Suede Smart Loafers', 'Savile Loom', 6999, 4999, 0, SHOE_SIZES, ['Cognac', 'Navy', 'Black'], IMG.footwear, 'Hand-stitched apron tassel loafers delivering timeless poise with cushioned arch support.'],

  // Beauty and Accessories (5)
  ['beauty-accessories', 'beauty-fragrances', 'unisex', 'Noir Oud & Amber Eau de Parfum 100ml', 'Atelier Noir Femme', 5999, 4499, 1, ['100 ml'], ['Black', 'Gold'], IMG.beauty, 'Opulent woody oriental fragrance layered with saffron, aged oud, velvety rose, and warm amber.'],
  ['beauty-accessories', 'beauty-fragrances', 'unisex', 'Blanc Bergamot & Neroli EDP 50ml', 'Maison Belle', 4499, 3299, 0, ['50 ml'], ['Ivory', 'Champagne'], IMG.beauty, 'Luminous unisex botanical scent blending crisp Italian bergamot, white tea, and soft cedarwood.'],
  ['beauty-accessories', 'beauty-skincare', 'unisex', '24K Gold Radiance Facial Serum', 'Maison Belle', 2999, 2199, 0, ['30 ml'], ['Gold'], IMG.beauty, 'Fast-absorbing niacinamide and hyaluronic glow serum infused with soothing botanical extracts.'],
  ['beauty-accessories', 'beauty-skincare', 'unisex', 'Velvet Matte Luxe Lipstick Trio', 'Atelier Noir Femme', 2499, 1799, 1, ['Set of 3'], ['Burgundy', 'Rose', 'Terracotta'], IMG.beauty, 'Creamy pigment-rich lipsticks formulated with shea butter and vitamin E in magnetic gold tubes.'],
  ['beauty-accessories', 'beauty-eyewear-scarves', 'unisex', 'Cashmere-Blend Oversized Travel Wrap', 'Savile Loom', 4999, 3499, 0, ONE_SIZE, ['Beige', 'Black', 'Camel'], IMG.seasonal, 'Feather-light Mongolian-blend shawl doubling as a statement scarf or refined flight wrap.'],

  // Seasonal Collections (6)
  ['seasonal-collections', 'seasonal-winter', 'women', 'Double-Faced Camel Wool Trench', 'Atelier Noir Femme', 16999, 12499, 1, CLOTHING_SIZES, ['Camel', 'Black', 'Cream'], IMG.seasonal, 'Hand-finished Australian merino wool overcoat cut with sculptural lapel and waist sash.'],
  ['seasonal-collections', 'seasonal-winter', 'men', 'Merino Turtleneck Cashmere Knit', 'Savile Loom', 7499, 5499, 0, CLOTHING_SIZES, ['Charcoal', 'Cream', 'Black'], IMG.seasonal, 'Sumptuous cold-weather turtleneck spun from superfine merino wool blended with pure cashmere.'],
  ['seasonal-collections', 'seasonal-winter', 'unisex', 'Quilted Down City Puffer Coat', 'Noir Atelier', 11999, 8499, 1, CLOTHING_SIZES, ['Black', 'Olive', 'Sand'], IMG.seasonal, 'Water-resistant matte shell insulated with ethical featherlight fill for crisp winter days.'],
  ['seasonal-collections', 'seasonal-festive', 'women', 'Royal Tissue Gold Lehenga Edit', 'Zari Heritage', 24999, 18999, 2, CLOTHING_SIZES, ['Gold', 'Ivory', 'Rose'], IMG.sarees, 'Limited-edition celebratory couture ensemble draped in hand-loomed crushed zari tissue silk.'],
  ['seasonal-collections', 'seasonal-festive', 'men', 'Heritage Brocade Festive Nehru Vest', 'Zari Heritage', 6499, 4699, 2, CLOTHING_SIZES, ['Champagne', 'Black', 'Maroon'], IMG.menEthnic, 'Woven silk jacquard waistcoat curated to elevate solid kurtas across weddings and festivals.'],
  ['seasonal-collections', 'seasonal-festive', 'unisex', 'Festive Velvet Gift Hamper Set', 'Zari Heritage', 4999, 3499, 2, ONE_SIZE, ['Gold', 'Maroon'], IMG.beauty, 'Curated luxury celebration box uniting silk pocket scarf, artisanal candle, and signature oud mist.'],
];

export const CATALOG_PRODUCTS = RAW_PRODUCTS.map((p, idx) => {
  const [catSlug, subSlug, gender, name, brand, origPrice, sellPrice, vendorIdx, sizes, colors, imgArr, description] = p;
  const discountPercent = Math.round(((origPrice - sellPrice) / origPrice) * 100);
  // Rotate images so adjacent products look varied
  const images = imgArr.map((_, i) => imgArr[(idx + i) % imgArr.length]);
  // Give a realistic spread of flags
  const isTrending = idx % 5 === 0 || idx % 11 === 0 ? 1 : 0;
  const isNewArrival = idx % 4 === 0 || idx >= RAW_PRODUCTS.length - 12 ? 1 : 0;
  const isBestSeller = idx % 6 === 0 || idx % 9 === 0 ? 1 : 0;
  const isFeatured = idx % 7 === 0 ? 1 : 0;
  const isSpecialOffer = discountPercent >= 29 ? 1 : 0;
  const sku = `SL-${gender.slice(0, 1).toUpperCase()}${subSlug.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase()}-${String(idx + 101).padStart(4, '0')}`;

  return {
    sku,
    catSlug,
    subSlug,
    gender,
    name,
    brand,
    originalPrice: origPrice,
    sellingPrice: sellPrice,
    discountPercent,
    costPrice: Math.round(sellPrice * 0.56),
    vendorIdx,
    sizes,
    colors,
    images,
    description,
    isTrending,
    isNewArrival,
    isBestSeller,
    isFeatured,
    isSpecialOffer,
    // Create realistic low-stock and out-of-stock examples
    stockProfile: idx % 19 === 0 ? 'out' : idx % 9 === 0 ? 'low' : 'normal',
  };
});
