const bcrypt = require('bcrypt');
const database = require('../config/database');
const { Product, User } = require('../models');

const sampleProducts = [
  {
    name: "Handwoven Mohair Throw",
    description: "Loomed in the Karoo from Eastern Cape mohair. Warm, light and made to outlast a few winters on the couch.",
    price: 1450.00,
    category: "home-living",
    icon: "fas fa-couch",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Material": "100% Eastern Cape mohair",
      "Size": "1.4m x 2m",
      "Care": "Dry clean only",
      "Made in": "Graaff-Reinet"
    }),
    inventory: 15
  },
  {
    name: "Rooibos & Honeybush Sampler",
    description: "Six single-estate blends from the Cederberg, packed within a week of harvest. Caffeine free.",
    price: 285.00,
    category: "food-drink",
    icon: "fas fa-mug-hot",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Contents": "6 x 50g tins",
      "Origin": "Clanwilliam, Western Cape",
      "Caffeine": "None",
      "Shelf life": "24 months"
    }),
    inventory: 40
  },
  {
    name: "Beaded Ndebele Wall Piece",
    description: "Glass-bead panel made by a womens collective outside Siyabuswa. Every piece is one of one.",
    price: 2100.00,
    category: "art-craft",
    icon: "fas fa-palette",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Size": "60cm x 40cm",
      "Materials": "Glass beads on canvas",
      "Mounting": "Ready to hang",
      "Made in": "Mpumalanga"
    }),
    inventory: 4
  },
  {
    name: "Leather Veldskoen — Tan",
    description: "Full-grain leather with a stitched sole. Stiff for a week, then yours for years.",
    price: 1290.00,
    category: "fashion",
    icon: "fas fa-shoe-prints",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Upper": "Full-grain leather",
      "Sole": "Stitched rubber",
      "Sizes": "UK 4 - 12",
      "Made in": "Cape Town"
    }),
    inventory: 22
  },
  {
    name: "Marula & Baobab Body Oil",
    description: "Cold-pressed marula with baobab, bottled in Limpopo. Unscented, vegan and not tested on animals.",
    price: 340.00,
    category: "beauty-wellness",
    icon: "fas fa-spa",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Volume": "150ml",
      "Ingredients": "Marula oil, baobab oil, vitamin E",
      "Scent": "Unscented",
      "Vegan": "Yes"
    }),
    inventory: 60
  },
  {
    name: "Braai Grid & Tongs Set",
    description: "Stainless hinged grid with hardwood-handled tongs. Fits most standard braai stands.",
    price: 690.00,
    category: "sport-outdoor",
    icon: "fas fa-fire",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Grid": "40cm x 30cm stainless steel",
      "Tongs": "45cm, kiaat handle",
      "Dishwasher safe": "Grid only",
      "Warranty": "2 years"
    }),
    inventory: 18
  },
  {
    name: "Shweshwe Cotton Apron",
    description: "Three Cats shweshwe with an adjustable neck strap and two deep front pockets.",
    price: 395.00,
    category: "home-living",
    icon: "fas fa-kitchen-set",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Fabric": "100% cotton shweshwe",
      "Fit": "One size, adjustable",
      "Care": "Machine wash cold",
      "Made in": "Durban"
    }),
    inventory: 30
  },
  {
    name: "Wire & Bead Guinea Fowl",
    description: "Hand-bent wire sculpture wrapped in seed beads. A Cape Town roadside classic, made properly.",
    price: 480.00,
    category: "art-craft",
    icon: "fas fa-dove",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Height": "35cm",
      "Materials": "Galvanised wire, glass seed beads",
      "Indoor / outdoor": "Both",
      "Made in": "Western Cape"
    }),
    inventory: 25
  },
  {
    name: "Amarula Fudge Box",
    description: "Slow-boiled cream fudge with a proper knock of Amarula. Twelve pieces, boxed for gifting.",
    price: 165.00,
    category: "food-drink",
    icon: "fas fa-cookie-bite",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Contents": "12 pieces, 320g",
      "Contains": "Dairy, alcohol (2%)",
      "Age restriction": "18+",
      "Shelf life": "8 weeks"
    }),
    inventory: 45
  },
  {
    name: "Canvas Cooler Bag — 24 Can",
    description: "Waxed canvas with a leather strap and a foil-lined interior. Holds ice for about eight hours.",
    price: 850.00,
    category: "sport-outdoor",
    icon: "fas fa-bag-shopping",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Capacity": "24 cans",
      "Ice retention": "8 hours",
      "Exterior": "Waxed canvas",
      "Strap": "Leather, adjustable"
    }),
    inventory: 20
  },
  {
    name: "Protea Seed Growing Kit",
    description: "King protea seeds, coir plugs and a fynbos-friendly feed. Instructions for Highveld and coastal.",
    price: 250.00,
    category: "garden-diy",
    icon: "fas fa-seedling",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Contains": "20 seeds, 20 plugs, 200g feed",
      "Germination": "4 - 8 weeks",
      "Best sown": "Autumn",
      "Difficulty": "Intermediate"
    }),
    inventory: 35
  },
  {
    name: "Solar Power Bank 20 000mAh",
    description: "Load-shedding kit essential. Charges two devices at once and tops up in the sun over a weekend.",
    price: 599.00,
    category: "electronics",
    icon: "fas fa-battery-full",
    images: JSON.stringify([]),
    specifications: JSON.stringify({
      "Capacity": "20 000mAh",
      "Outputs": "2 x USB-A, 1 x USB-C",
      "Solar top-up": "Yes",
      "Warranty": "12 months"
    }),
    inventory: 50
  }
];

async function seedDatabase() {
  try {
    console.log('Starting database seeding...');
    
    // Connect to database
    await database.connect();
    
    // Create admin user using User model
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@cyberpunk-store.com';
    const existingAdmin = await User.findByEmail(adminEmail);
    
    if (!existingAdmin) {
      const adminUser = await User.create({
        email: adminEmail,
        password: process.env.ADMIN_PASSWORD || 'admin123',
        firstName: 'Admin',
        lastName: 'User',
        isAdmin: true
      });
      console.log('✓ Admin user created:', adminUser.email);
    } else {
      console.log('✓ Admin user already exists:', existingAdmin.email);
    }
    
    // Create a test customer user
    const customerEmail = 'customer@test.com';
    const existingCustomer = await User.findByEmail(customerEmail);
    
    if (!existingCustomer) {
      const customerUser = await User.create({
        email: customerEmail,
        password: 'customer123',
        firstName: 'Test',
        lastName: 'Customer',
        phone: '+27821234567',
        isAdmin: false
      });
      console.log('✓ Test customer created:', customerUser.email);
    } else {
      console.log('✓ Test customer already exists:', existingCustomer.email);
    }
    
    // Insert sample products using Product model
    let createdCount = 0;
    let existingCount = 0;
    
    for (const productData of sampleProducts) {
      // Check if product already exists
      const existingProducts = await Product.findAll({ search: productData.name });
      const exists = existingProducts.some(p => p.name === productData.name);
      
      if (!exists) {
        const product = new Product({
          name: productData.name,
          description: productData.description,
          price: productData.price,
          category: productData.category,
          icon: productData.icon,
          images: productData.images,
          specifications: productData.specifications,
          inventory: productData.inventory,
          isActive: true
        });
        
        await product.save();
        createdCount++;
        console.log(`✓ Created product: ${product.name}`);
      } else {
        existingCount++;
        console.log(`- Product already exists: ${productData.name}`);
      }
    }
    
    console.log(`\nSeeding Summary:`);
    console.log(`- Products created: ${createdCount}`);
    console.log(`- Products already existed: ${existingCount}`);
    console.log(`- Total products in catalog: ${createdCount + existingCount}`);
    
    // Display inventory summary
    const allProducts = await Product.findAll({ isActive: true });
    const totalInventory = allProducts.reduce((sum, p) => sum + p.inventory, 0);
    console.log(`- Total inventory items: ${totalInventory}`);
    
    console.log('\nDatabase seeding completed successfully!');
    
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  } finally {
    await database.close();
  }
}

// Run seeding if this file is executed directly
if (require.main === module) {
  seedDatabase();
}

module.exports = { seedDatabase };