const request = require('supertest');
const app = require('../server');
const database = require('../config/database');
const { Product, User } = require('../models');

describe('Inventory Management', () => {
  let adminToken;
  let adminUser;
  let testProduct;

  beforeAll(async () => {
    // Create admin user
    adminUser = new User({
      email: 'admin@test.com',
      password: 'password123',
      firstName: 'Admin',
      lastName: 'User',
      isAdmin: true
    });
    await adminUser.save();

    // Login to get token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@test.com',
        password: 'password123'
      });

    adminToken = loginResponse.body.data.token;

    // Create test product
    testProduct = new Product({
      name: 'Test Gadget',
      description: 'A test cyberpunk gadget',
      price: 99.99,
      category: 'test',
      icon: 'fas fa-microchip',
      inventory: 10,
      isActive: true
    });
    await testProduct.save();
  });

  afterAll(async () => {
    // Clean up
    if (testProduct) await testProduct.delete();
    if (adminUser) await adminUser.delete();
  });

  describe('Inventory Dashboard', () => {
    test('should get inventory dashboard data', async () => {
      const response = await request(app)
        .get('/api/admin/inventory/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('summary');
      expect(response.body.data).toHaveProperty('lowStockProducts');
      expect(response.body.data).toHaveProperty('outOfStockProducts');
    });

    test('should require admin access', async () => {
      const response = await request(app)
        .get('/api/admin/inventory/dashboard');

      expect(response.status).toBe(401);
    });
  });

  describe('Inventory Alerts', () => {
    test('should get inventory alerts', async () => {
      const response = await request(app)
        .get('/api/admin/inventory/alerts')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('alerts');
      expect(response.body.data).toHaveProperty('totalAlerts');
    });

    test('should filter alerts by threshold', async () => {
      const response = await request(app)
        .get('/api/admin/inventory/alerts?threshold=15')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Inventory Updates', () => {
    test('should update product inventory', async () => {
      const newInventory = 25;
      const response = await request(app)
        .put(`/api/admin/inventory/products/${testProduct.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ inventory: newInventory });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.product.inventory).toBe(newInventory);
    });

    test('should validate inventory quantity', async () => {
      const response = await request(app)
        .put(`/api/admin/inventory/products/${testProduct.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ inventory: -5 });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    test('should handle non-existent product', async () => {
      const response = await request(app)
        .put('/api/admin/inventory/products/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ inventory: 10 });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Bulk Inventory Updates', () => {
    test('should bulk update inventory', async () => {
      const updates = [
        { productId: testProduct.id, quantity: 50 }
      ];

      const response = await request(app)
        .put('/api/admin/inventory/bulk-update')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ updates });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.summary.successful).toBe(1);
      expect(response.body.data.summary.failed).toBe(0);
    });

    test('should validate bulk update data', async () => {
      const response = await request(app)
        .put('/api/admin/inventory/bulk-update')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ updates: [] });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Product Model Inventory Methods', () => {
    test('should reduce inventory correctly', async () => {
      const initialInventory = testProduct.inventory;
      const reduceBy = 5;
      
      const success = await testProduct.reduceInventory(reduceBy);
      expect(success).toBe(true);
      expect(testProduct.inventory).toBe(initialInventory - reduceBy);
    });

    test('should not reduce inventory below zero', async () => {
      const success = await testProduct.reduceInventory(1000);
      expect(success).toBe(false);
    });

    test('should check stock status correctly', async () => {
      // Set inventory to 3 for testing
      await testProduct.updateInventory(3);
      
      expect(testProduct.isLowStock(5)).toBe(true);
      expect(testProduct.isOutOfStock()).toBe(false);
      
      // Set to 0
      await testProduct.updateInventory(0);
      expect(testProduct.isOutOfStock()).toBe(true);
    });

    test('should get inventory status', async () => {
      await testProduct.updateInventory(10);
      expect(testProduct.getInventoryStatus(5)).toBe('in_stock');
      
      await testProduct.updateInventory(3);
      expect(testProduct.getInventoryStatus(5)).toBe('low_stock');
      
      await testProduct.updateInventory(0);
      expect(testProduct.getInventoryStatus(5)).toBe('out_of_stock');
    });
  });

  describe('Low Stock Detection', () => {
    test('should get low stock products', async () => {
      // Set test product to low stock
      await testProduct.updateInventory(2);
      
      const lowStockProducts = await Product.getLowStock(5);
      const testProductInList = lowStockProducts.find(p => p.id === testProduct.id);
      
      expect(testProductInList).toBeDefined();
      expect(testProductInList.inventory).toBe(2);
    });

    test('should get out of stock products', async () => {
      // Set test product to out of stock
      await testProduct.updateInventory(0);
      
      const outOfStockProducts = await Product.getOutOfStock();
      const testProductInList = outOfStockProducts.find(p => p.id === testProduct.id);
      
      expect(testProductInList).toBeDefined();
      expect(testProductInList.inventory).toBe(0);
    });
  });

  describe('Inventory Summary', () => {
    test('should get inventory summary', async () => {
      const summary = await Product.getInventorySummary();
      
      expect(summary).toHaveProperty('totalProducts');
      expect(summary).toHaveProperty('outOfStockCount');
      expect(summary).toHaveProperty('lowStockCount');
      expect(summary).toHaveProperty('inStockCount');
      expect(summary).toHaveProperty('totalInventoryValue');
      expect(summary).toHaveProperty('averageInventory');
      
      expect(typeof summary.totalProducts).toBe('number');
      expect(typeof summary.averageInventory).toBe('number');
    });
  });
});