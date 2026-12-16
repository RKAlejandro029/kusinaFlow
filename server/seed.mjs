export const demoRoles = {
  'admin@scanserve.demo': 'admin',
  'kitchen@scanserve.demo': 'kitchen',
  'service@scanserve.demo': 'service'
};

export function demoRestaurant() {
  const yesterday = new Date(Date.now() - 86400000).toISOString();
  const sampleItems = [{ id: 'adobo', name: 'Chicken Adobo Bowl', quantity: 1, options: [], notes: '', amount: 21500 }];
  return {
    slug: 'mesa-demo', name: 'Mesa at Bayan', demo: true,
    description: 'Filipino favorites for the whole table.',
    taxBps: 0, serviceBps: 0, targetMinutes: 20, orderEditGraceSeconds: 0, nextNumber: 101,
    branches: [{ id: 'qc', name: 'Quezon City' }, { id: 'makati', name: 'Makati' }],
    tables: [{ code: 'demo-table-12', name: '12', branch: 'qc', active: true },
      { code: 'demo-table-04', name: '04', branch: 'qc', active: true },
      { code: 'demo-table-08', name: '08', branch: 'makati', active: true }],
    categories: [{ id: 'mains', name: 'Mains' }, { id: 'meals', name: 'Rice meals' }, { id: 'sides', name: 'Sides' }, { id: 'drinks', name: 'Drinks' }, { id: 'sweets', name: 'Desserts' }],
    menu: [
      { id: 'sisig', name: 'Sizzling Pork Sisig', category: 'mains', price: 26500, description: 'Crisp pork, onions and chilies with a squeeze of calamansi.', allergens: 'Soy, eggs', featured: true, pairs: ['rice', 'tea'],
        options: [{ id: 'egg', name: 'Add fried egg', price: 3000 }, { id: 'spicy', name: 'Extra chili', price: 0 }] },
      { id: 'adobo', name: 'Chicken Adobo Bowl', category: 'mains', price: 21500, description: 'Soy and vinegar-braised chicken over garlic rice.', allergens: 'Soy', featured: true, pairs: ['tea'],
        options: [{ id: 'egg', name: 'Add fried egg', price: 3000 }] },
      { id: 'pancit', name: 'Pancit Canton', category: 'mains', price: 19500, description: 'Wok-tossed egg noodles with vegetables and calamansi.', allergens: 'Eggs, wheat, soy', pairs: ['tea'] },
      { id: 'rice', name: 'Garlic Rice', category: 'sides', price: 5500, description: 'Sinangag with toasted garlic.', allergens: '', dietary: 'Plant-based' },
      { id: 'lumpia', name: 'Lumpiang Shanghai', category: 'sides', price: 13500, description: 'Six crisp pork spring rolls with sweet chili sauce.', allergens: 'Wheat' },
      { id: 'tea', name: 'Calamansi Iced Tea', category: 'drinks', price: 8500, description: 'House-brewed tea with fresh calamansi.', allergens: '', dietary: 'Plant-based' },
      { id: 'halo', name: 'Halo-Halo', category: 'sweets', price: 15500, description: 'Shaved ice, sweet beans, leche flan and ube ice cream.', allergens: 'Milk, eggs' },
      { id: 'sinigang', name: 'Pork Sinigang', category: 'mains', price: 29500, description: 'Pork and vegetables in a tangy tamarind broth.', allergens: 'Fish', pairs: ['rice'] },
      { id: 'tinola', name: 'Chicken Tinola', category: 'mains', price: 24500, description: 'Ginger chicken soup with green papaya and leafy greens.', allergens: 'Fish', pairs: ['rice'] },
      { id: 'kare-kare', name: 'Beef Kare-Kare', category: 'mains', price: 34500, description: 'Tender beef and vegetables in peanut sauce, with bagoong on the side.', allergens: 'Peanuts, shellfish', pairs: ['rice'] },
      { id: 'tapsilog', name: 'Beef Tapsilog', category: 'meals', price: 22500, description: 'Marinated beef tapa, garlic rice and a fried egg.', allergens: 'Soy, wheat, eggs' },
      { id: 'tocilog', name: 'Pork Tocilog', category: 'meals', price: 19500, description: 'Sweet pork tocino, garlic rice and a fried egg.', allergens: 'Soy, eggs' },
      { id: 'bangsilog', name: 'Bangsilog', category: 'meals', price: 23500, description: 'Fried boneless bangus, garlic rice and a fried egg.', allergens: 'Fish, eggs' },
      { id: 'chicken-inasal', name: 'Chicken Inasal Meal', category: 'meals', price: 24500, description: 'Grilled calamansi chicken served with rice and atchara.', allergens: 'Soy, fish' },
      { id: 'fries', name: 'Crispy Fries', category: 'sides', price: 9500, description: 'Golden potato fries with tomato ketchup.', allergens: '', dietary: 'Plant-based' },
      { id: 'tokwat-baboy', name: 'Tokwa’t Baboy', category: 'sides', price: 16500, description: 'Crisp tofu and pork with a tangy soy-vinegar dressing.', allergens: 'Soy, wheat' },
      { id: 'calamansi-juice', name: 'Fresh Calamansi Juice', category: 'drinks', price: 7500, description: 'Fresh calamansi juice served over ice.', allergens: '', dietary: 'Plant-based' },
      { id: 'sago-gulaman', name: 'Sago’t Gulaman', category: 'drinks', price: 8500, description: 'Brown sugar cooler with sago pearls and gulaman.', allergens: '', dietary: 'Plant-based' },
      { id: 'mango-shake', name: 'Mango Shake', category: 'drinks', price: 12500, description: 'Ripe mango blended with milk and ice.', allergens: 'Milk' },
      { id: 'iced-coffee', name: 'Iced Latte', category: 'drinks', price: 11500, description: 'Espresso and milk poured over ice.', allergens: 'Milk' },
      { id: 'buko-juice', name: 'Buko Juice', category: 'drinks', price: 8500, description: 'Young coconut juice with tender coconut strips.', allergens: '', dietary: 'Plant-based' },
      { id: 'bottled-water', name: 'Bottled Water', category: 'drinks', price: 3500, description: 'Chilled purified water, 500 mL.', allergens: '' },
      { id: 'leche-flan', name: 'Leche Flan', category: 'sweets', price: 9500, description: 'Silky egg custard with caramel syrup.', allergens: 'Milk, eggs' },
      { id: 'turon', name: 'Banana Turon', category: 'sweets', price: 8500, description: 'Two crisp banana and jackfruit rolls with caramelized sugar.', allergens: 'Wheat' }
    ].map(item => ({ available: true, featured: false, options: [], pairs: [], image: '', dietary: '', ...item })),
    employees: [], orders: [{ id: 'example-order-100', number: 100, table: 'demo-table-04', tableName: '04', branch: 'qc',
      status: 'completed', createdAt: yesterday, items: sampleItems, subtotal: 21500, tax: 0, service: 0, total: 21500,
      history: [{ status: 'completed', at: yesterday }], payment: { method: 'cash', status: 'paid', paidAt: yesterday }, splits: [] }],
    sessions: [], assistance: [], promotions: [], audit: [], rates: []
  };
}
