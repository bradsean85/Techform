const request = require('supertest');
const app = require('../server');
const database = require('../config/database');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');

describe('Analytics API Endpoints', () => {
  let adminToken;
  let testUser;
  let testProducts = [];
  let testOrders = [];

  beforeAll(async () => {
    // Create admin user
    const adminUser = await User.create({
      email: 'admin@test.com',
      password: 'password123',
      firstName: 'Admin',
      lastName: 'User',
      isAdmin: true
    });

    // Login to get admin token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@test.com',
        password: 'password123'
      });

    adminToken = loginResponse.body.data.token;

    // Create test customer
    testUser = await User.create({
      email: 'customer@test.com',
      password: 'password123',
      firstName: 'Test',
      lastName: 'Customer'
    });

    // Create test products
    const productData = [
      {
        name: 'Neural Processor X1',
        description: 'Advanced neural processing unit',
        price: 299.99,
        category: 'processors',
        inventory: 50
      },
      {
        name: 'Quantum Graphics Card',
        description: 'High-performance quantum graphics',
        price: 599.99,
        category: 'graphics',
        inventory: 30
      },
      {
        name: 'Cyber Memory Module',
        description: 'High-speed cyber memory',
        price: 149.99,
        category: 'memory',
        inventory: 100
      }
    ];

    for (const data of productData) {
      const product = await Product.create(data);
      testProducts.push(product);
    }

    // Create test orders
    const orderData = [
      {
        userId: testUser.id,
        items: [
          { productId: testProducts[0].id, quantity: 2 },
          { productId: testProducts[1].id, quantity: 1 }
        ],
        shippingAddress: {
          street: '123 Test St',
          city: 'Test City',
          state: 'TS',
          zipCode: '12345'
        },
        paymentMethod: 'credit_card',
        paymentStatus: 'completed'
      },
      {
        userId: testUser.id,
        items: [
          { productId: testProducts[2].id, quantity: 3 }
        ],
        shippingAddress: {
          street: '123 Test St',
          city: 'Test City',
          state: 'TS',
          zipCode: '12345'
        },
        paymentMethod: 'credit_card',
        paymentStatus: 'completed'
      }
    ];

    for (const data of orderData) {
      const order = await Order.create(data);
      testOrders.push(order);
    }
  });

  afterAll(async () => {
    // Clean up test data
    await database.run('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id = ?)', [testUser.id]);
    await database.run('DELETE FROM orders WHERE user_id = ?', [testUser.id]);
    await database.run('DELETE FROM products WHERE name LIKE ?', ['%Test%']);
    await database.run('DELETE FROM users WHERE email LIKE ?', ['%@test.com']);
  });

  describe('GET /api/admin/analytics/sales', () => {
    it('should return sales analytics for admin', async () => {
      const response = await request(app)
        .get('/api/admin/analytics/sales')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('summary');
      expect(response.body.data).toHaveProperty('salesByStatus');
      expect(response.body.data).toHaveProperty('salesTrend');
      expect(response.body.data.summary).toHaveProperty('order_count');
      expect(response.body.data.summary).toHaveProperty('total_revenue');
      expect(response.body.data.summary).toHaveProperty('average_order_value');
    });

    it('should filter sales analytics by date range', async () => {
      const dateFrom = '2024-01-01';
      const dateTo = '2024-12-31';

      const response = await request(app)
        .get(`/api/admin/analytics/sales?dateFrom=${dateFrom}&dateTo=${dateTo}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('summary');
    });

    it('should return different periods for sales trend', async () => {
      const response = await request(app)
        .get('/api/admin/analytics/sales?period=weekly')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.period).toBe('weekly');
    });

    it('should require admin authentication', async () => {
      const response = await request(app)
        .get('/api/admin/analytics/sales');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/admin/analytics/revenue', () => {
    it('should return revenue analytics for admin', async () => {
      const response = await request(app)
        .get('/api/admin/analytics/revenue')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('revenueTrend');
      expect(response.body.data).toHaveProperty('revenueByCategory');
      expect(response.body.data).toHaveProperty('currentPeriodRevenue');
    });
  });

  describe('GET /api/admin/analytics/products', () => {
    it('should return product performance analytics', async () => {
      const response = await request(app)
        .get('/api/admin/analytics/products')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('bestSellingProducts');
      expect(response.body.data).toHaveProperty('topRevenueProducts');
      expect(response.body.data).toHaveProperty('lowPerformingProducts');
    });

    it('should limit results based on limit parameter', async () => {
      const response = await request(app)
        .get('/api/admin/analytics/products?limit=5')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.bestSellingProducts.length).toBeLessThanOrEqual(5);
    });
  });

  describe('GET /api/admin/analytics/customers', () => {
    it('should return customer insights', async () => {
      const response = await request(app)
        .get('/api/admin/analytics/customers')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('topCustomers');
      expect(response.body.data).toHaveProperty('customerAcquisition');
      expect(response.body.data).toHaveProperty('orderFrequency');
      expect(response.body.data).toHaveProperty('customerSegments');
    });
  });

  describe('GET /api/admin/analytics/dashboard', () => {
    it('should return comprehensive dashboard analytics', async () => {
      const response = await request(app)
        .get('/api/admin/analytics/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('sales');
      expect(response.body.data).toHaveProperty('revenue');
      expect(response.body.data).toHaveProperty('products');
      expect(response.body.data).toHaveProperty('customers');
      expect(response.body.data).toHaveProperty('inventory');
      expect(response.body.data).toHaveProperty('generatedAt');
    });
  });

  describe('GET /api/admin/reports/sales/export', () => {
    it('should export sales report as JSON', async () => {
      const response = await request(app)
        .get('/api/admin/reports/sales/export')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('report');
      expect(response.body.data).toHaveProperty('summary');
      expect(response.body.data).toHaveProperty('exportedAt');
    });

    it('should export sales report as CSV', async () => {
      const response = await request(app)
        .get('/api/admin/reports/sales/export?format=csv')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('text/csv');
    });
  });

  describe('GET /api/admin/reports/inventory/export', () => {
    it('should export inventory report as JSON', async () => {
      const response = await request(app)
        .get('/api/admin/reports/inventory/export')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('report');
      expect(response.body.data).toHaveProperty('summary');
    });

    it('should export inventory report as CSV', async () => {
      const response = await request(app)
        .get('/api/admin/reports/inventory/export?format=csv')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('text/csv');
    });
  });

  describe('POST /api/admin/reports/schedule', () => {
    it('should schedule automated reports', async () => {
      const response = await request(app)
        .post('/api/admin/reports/schedule')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reportType: 'sales',
          frequency: 'weekly',
          recipients: ['admin@test.com']
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('scheduleId');
      expect(response.body.data).toHaveProperty('nextRun');
      expect(response.body.data.reportType).toBe('sales');
      expect(response.body.data.frequency).toBe('weekly');
    });

    it('should validate required fields for scheduling', async () => {
      const response = await request(app)
        .post('/api/admin/reports/schedule')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reportType: 'sales'
          // Missing frequency
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should validate report type and frequency', async () => {
      const response = await request(app)
        .post('/api/admin/reports/schedule')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reportType: 'invalid',
          frequency: 'invalid'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });
});