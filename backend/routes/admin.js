const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const Merchant = require('../models/Merchant');
const ProductSubmission = require('../models/ProductSubmission');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validateQuantity, validateRequired } = require('../utils/validation');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/products');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'product-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Get inventory dashboard data
router.get('/inventory/dashboard', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { lowStockThreshold = 5 } = req.query;
    const threshold = parseInt(lowStockThreshold);

    // Get inventory summary
    const summary = await Product.getInventorySummary();
    
    // Get low stock products
    const lowStockProducts = await Product.getLowStock(threshold);
    
    // Get out of stock products
    const outOfStockProducts = await Product.getOutOfStock();

    res.json({
      success: true,
      data: {
        summary,
        lowStockProducts: lowStockProducts.map(product => product.toJSON()),
        outOfStockProducts: outOfStockProducts.map(product => product.toJSON()),
        lowStockThreshold: threshold
      }
    });

  } catch (error) {
    console.error('Inventory dashboard error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INVENTORY_DASHBOARD_FAILED',
        message: 'Failed to fetch inventory dashboard data'
      }
    });
  }
});

// Get low stock alerts
router.get('/inventory/alerts', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { threshold = 5 } = req.query;
    const lowStockThreshold = parseInt(threshold);

    const lowStockProducts = await Product.getLowStock(lowStockThreshold);
    const outOfStockProducts = await Product.getOutOfStock();

    const alerts = [
      ...outOfStockProducts.map(product => ({
        id: product.id,
        type: 'out_of_stock',
        severity: 'critical',
        product: product.toJSON(),
        message: `${product.name} is out of stock`,
        actionRequired: 'Restock immediately'
      })),
      ...lowStockProducts.filter(p => p.inventory > 0).map(product => ({
        id: product.id,
        type: 'low_stock',
        severity: 'warning',
        product: product.toJSON(),
        message: `${product.name} is running low (${product.inventory} remaining)`,
        actionRequired: 'Consider restocking soon'
      }))
    ];

    res.json({
      success: true,
      data: {
        alerts,
        totalAlerts: alerts.length,
        criticalAlerts: alerts.filter(a => a.severity === 'critical').length,
        warningAlerts: alerts.filter(a => a.severity === 'warning').length
      }
    });

  } catch (error) {
    console.error('Inventory alerts error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INVENTORY_ALERTS_FAILED',
        message: 'Failed to fetch inventory alerts'
      }
    });
  }
});

// Get all products with inventory details
router.get('/inventory/products', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { 
      category, 
      status, 
      lowStockThreshold = 5,
      sortBy = 'inventory',
      sortOrder = 'asc',
      limit 
    } = req.query;

    const filters = { isActive: status !== 'inactive' };
    
    if (category) filters.category = category;
    if (limit) filters.limit = parseInt(limit);

    let products = await Product.findAll(filters);

    // Filter by inventory status if specified
    if (status === 'low_stock') {
      products = products.filter(p => p.isLowStock(parseInt(lowStockThreshold)));
    } else if (status === 'out_of_stock') {
      products = products.filter(p => p.isOutOfStock());
    } else if (status === 'in_stock') {
      products = products.filter(p => p.inventory > parseInt(lowStockThreshold));
    }

    // Sort products
    products.sort((a, b) => {
      let aValue = a[sortBy];
      let bValue = b[sortBy];
      
      if (sortBy === 'inventory') {
        aValue = parseInt(aValue) || 0;
        bValue = parseInt(bValue) || 0;
      }
      
      if (sortOrder === 'desc') {
        return bValue > aValue ? 1 : -1;
      } else {
        return aValue > bValue ? 1 : -1;
      }
    });

    // Add inventory status to each product
    const productsWithStatus = products.map(product => ({
      ...product.toJSON(),
      inventoryStatus: product.getInventoryStatus(parseInt(lowStockThreshold)),
      isLowStock: product.isLowStock(parseInt(lowStockThreshold)),
      isOutOfStock: product.isOutOfStock()
    }));

    res.json({
      success: true,
      data: {
        products: productsWithStatus,
        count: productsWithStatus.length,
        filters: { category, status, lowStockThreshold, sortBy, sortOrder }
      }
    });

  } catch (error) {
    console.error('Admin products fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'ADMIN_PRODUCTS_FETCH_FAILED',
        message: 'Failed to fetch products for admin'
      }
    });
  }
});

// Update product inventory
router.put('/inventory/products/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { inventory } = req.body;

    if (!validateQuantity(id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PRODUCT_ID',
          message: 'Invalid product ID'
        }
      });
    }

    if (!validateQuantity(inventory)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_INVENTORY',
          message: 'Inventory must be a valid non-negative number'
        }
      });
    }

    const product = await Product.findById(parseInt(id));
    if (!product) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'PRODUCT_NOT_FOUND',
          message: 'Product not found'
        }
      });
    }

    const oldInventory = product.inventory;
    const newInventory = parseInt(inventory);
    
    await product.updateInventory(newInventory);

    res.json({
      success: true,
      data: {
        product: product.toJSON(),
        inventoryChange: newInventory - oldInventory,
        message: `Inventory updated from ${oldInventory} to ${newInventory}`
      }
    });

  } catch (error) {
    console.error('Inventory update error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INVENTORY_UPDATE_FAILED',
        message: 'Failed to update inventory'
      }
    });
  }
});

// Bulk update inventory
router.put('/inventory/bulk-update', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { updates } = req.body;

    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_UPDATES',
          message: 'Updates must be a non-empty array'
        }
      });
    }

    // Validate all updates
    for (const update of updates) {
      if (!validateQuantity(update.productId) || !validateQuantity(update.quantity)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_UPDATE_DATA',
            message: 'Each update must have valid productId and quantity'
          }
        });
      }
    }

    const results = await Product.bulkUpdateInventory(updates);

    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;

    res.json({
      success: true,
      data: {
        results,
        summary: {
          total: results.length,
          successful: successCount,
          failed: failureCount
        }
      }
    });

  } catch (error) {
    console.error('Bulk inventory update error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'BULK_INVENTORY_UPDATE_FAILED',
        message: 'Failed to bulk update inventory'
      }
    });
  }
});

// Get comprehensive sales analytics with date range filtering
router.get('/analytics/sales', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { dateFrom, dateTo, period = 'daily' } = req.query;

    const filters = {};
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;

    const analytics = await Order.getSalesAnalytics(filters, period);

    res.json({
      success: true,
      data: analytics
    });

  } catch (error) {
    console.error('Sales analytics fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SALES_ANALYTICS_FETCH_FAILED',
        message: 'Failed to fetch sales analytics data'
      }
    });
  }
});

// Get revenue analytics with charts data
router.get('/analytics/revenue', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { dateFrom, dateTo, period = 'daily' } = req.query;

    const filters = {};
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;

    const revenueData = await Order.getRevenueAnalytics(filters, period);

    res.json({
      success: true,
      data: revenueData
    });

  } catch (error) {
    console.error('Revenue analytics fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'REVENUE_ANALYTICS_FETCH_FAILED',
        message: 'Failed to fetch revenue analytics data'
      }
    });
  }
});

// Get product performance analytics
router.get('/analytics/products', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { dateFrom, dateTo, limit = 10 } = req.query;

    const filters = {};
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;

    const productAnalytics = await Order.getProductPerformanceAnalytics(filters, parseInt(limit));

    res.json({
      success: true,
      data: productAnalytics
    });

  } catch (error) {
    console.error('Product analytics fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'PRODUCT_ANALYTICS_FETCH_FAILED',
        message: 'Failed to fetch product analytics data'
      }
    });
  }
});

// Get customer insights and analytics
router.get('/analytics/customers', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { dateFrom, dateTo, limit = 10 } = req.query;

    const filters = {};
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;

    const customerInsights = await Order.getCustomerInsights(filters, parseInt(limit));

    res.json({
      success: true,
      data: customerInsights
    });

  } catch (error) {
    console.error('Customer insights fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'CUSTOMER_INSIGHTS_FETCH_FAILED',
        message: 'Failed to fetch customer insights data'
      }
    });
  }
});

// Get comprehensive dashboard analytics
router.get('/analytics/dashboard', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;

    const filters = {};
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;

    const [
      salesAnalytics,
      revenueAnalytics,
      productAnalytics,
      customerInsights,
      inventorySummary
    ] = await Promise.all([
      Order.getSalesAnalytics(filters, 'daily'),
      Order.getRevenueAnalytics(filters, 'daily'),
      Order.getProductPerformanceAnalytics(filters, 5),
      Order.getCustomerInsights(filters, 5),
      Product.getInventorySummary()
    ]);

    res.json({
      success: true,
      data: {
        sales: salesAnalytics,
        revenue: revenueAnalytics,
        products: productAnalytics,
        customers: customerInsights,
        inventory: inventorySummary,
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Dashboard analytics fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'DASHBOARD_ANALYTICS_FETCH_FAILED',
        message: 'Failed to fetch dashboard analytics data'
      }
    });
  }
});

// Export sales report
router.get('/reports/sales/export', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { dateFrom, dateTo, format = 'json' } = req.query;

    const filters = {};
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;

    const reportData = await Order.generateSalesReport(filters);

    if (format === 'csv') {
      const csv = Order.convertToCSV(reportData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="sales-report-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(csv);
    } else {
      res.json({
        success: true,
        data: reportData,
        exportedAt: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('Sales report export error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SALES_REPORT_EXPORT_FAILED',
        message: 'Failed to export sales report'
      }
    });
  }
});

// Export inventory report
router.get('/reports/inventory/export', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { format = 'json' } = req.query;

    const reportData = await Product.generateInventoryReport();

    if (format === 'csv') {
      const csv = Product.convertToCSV(reportData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="inventory-report-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(csv);
    } else {
      res.json({
        success: true,
        data: reportData,
        exportedAt: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('Inventory report export error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INVENTORY_REPORT_EXPORT_FAILED',
        message: 'Failed to export inventory report'
      }
    });
  }
});

// Generate and schedule automated reports
router.post('/reports/schedule', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { reportType, frequency, recipients } = req.body;

    if (!reportType || !frequency) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_REQUIRED_FIELDS',
          message: 'Report type and frequency are required'
        }
      });
    }

    const validTypes = ['sales', 'inventory', 'analytics'];
    const validFrequencies = ['daily', 'weekly', 'monthly'];

    if (!validTypes.includes(reportType) || !validFrequencies.includes(frequency)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PARAMETERS',
          message: 'Invalid report type or frequency'
        }
      });
    }

    // For now, we'll just acknowledge the scheduling request
    // In a production environment, this would integrate with a job scheduler
    const scheduleId = `${reportType}-${frequency}-${Date.now()}`;

    res.json({
      success: true,
      data: {
        scheduleId,
        reportType,
        frequency,
        recipients: recipients || [],
        status: 'scheduled',
        nextRun: getNextRunDate(frequency),
        message: 'Report scheduling configured successfully'
      }
    });

  } catch (error) {
    console.error('Report scheduling error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'REPORT_SCHEDULING_FAILED',
        message: 'Failed to schedule automated report'
      }
    });
  }
});

// Helper function to calculate next run date
function getNextRunDate(frequency) {
  const now = new Date();
  switch (frequency) {
    case 'daily':
      now.setDate(now.getDate() + 1);
      now.setHours(9, 0, 0, 0); // 9 AM next day
      break;
    case 'weekly':
      now.setDate(now.getDate() + (7 - now.getDay() + 1)); // Next Monday
      now.setHours(9, 0, 0, 0);
      break;
    case 'monthly':
      now.setMonth(now.getMonth() + 1, 1); // First day of next month
      now.setHours(9, 0, 0, 0);
      break;
  }
  return now.toISOString();
}

// Get all orders (admin view)
router.get('/orders', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, paymentStatus, dateFrom, dateTo, limit } = req.query;

    const filters = {};
    if (status) filters.status = status;
    if (paymentStatus) filters.paymentStatus = paymentStatus;
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;
    if (limit) filters.limit = parseInt(limit);

    const orders = await Order.findAll(filters);

    res.json({
      success: true,
      data: {
        orders: orders.map(order => order.toJSON()),
        count: orders.length
      }
    });

  } catch (error) {
    console.error('Admin orders fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'ADMIN_ORDERS_FETCH_FAILED',
        message: 'Failed to fetch orders for admin'
      }
    });
  }
});

// Product Management Endpoints

// Create new product
router.post('/products', authenticateToken, requireAdmin, upload.single('image'), async (req, res) => {
  try {
    const { name, description, price, category, icon, specifications } = req.body;

    // Validate required fields
    if (!validateRequired(name) || !validateRequired(description) || !validateRequired(price) || !validateRequired(category)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_REQUIRED_FIELDS',
          message: 'Name, description, price, and category are required'
        }
      });
    }

    // Validate price
    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice <= 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PRICE',
          message: 'Price must be a positive number'
        }
      });
    }

    // Handle image upload
    let images = [];
    if (req.file) {
      images.push(`/uploads/products/${req.file.filename}`);
    }

    // Parse specifications if provided
    let parsedSpecs = {};
    if (specifications) {
      try {
        parsedSpecs = typeof specifications === 'string' ? JSON.parse(specifications) : specifications;
      } catch (error) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_SPECIFICATIONS',
            message: 'Specifications must be valid JSON'
          }
        });
      }
    }

    const productData = {
      name: name.trim(),
      description: description.trim(),
      price: numPrice,
      category: category.trim().toLowerCase(),
      icon: icon || 'fas fa-microchip',
      images: JSON.stringify(images),
      specifications: JSON.stringify(parsedSpecs),
      inventory: 0,
      isActive: true
    };

    const product = await Product.create(productData);

    res.status(201).json({
      success: true,
      data: {
        product: product.toJSON(),
        message: 'Product created successfully'
      }
    });

  } catch (error) {
    console.error('Product creation error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'PRODUCT_CREATION_FAILED',
        message: 'Failed to create product'
      }
    });
  }
});

// Update existing product
router.put('/products/:id', authenticateToken, requireAdmin, upload.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, category, icon, specifications, inventory, isActive } = req.body;

    if (!validateQuantity(id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PRODUCT_ID',
          message: 'Invalid product ID'
        }
      });
    }

    const product = await Product.findById(parseInt(id));
    if (!product) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'PRODUCT_NOT_FOUND',
          message: 'Product not found'
        }
      });
    }

    // Update fields if provided
    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (description !== undefined) updates.description = description.trim();
    if (price !== undefined) {
      const numPrice = parseFloat(price);
      if (isNaN(numPrice) || numPrice <= 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_PRICE',
            message: 'Price must be a positive number'
          }
        });
      }
      updates.price = numPrice;
    }
    if (category !== undefined) updates.category = category.trim().toLowerCase();
    if (icon !== undefined) updates.icon = icon;
    if (inventory !== undefined) {
      if (!validateQuantity(inventory)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_INVENTORY',
            message: 'Inventory must be a valid non-negative number'
          }
        });
      }
      updates.inventory = parseInt(inventory);
    }
    if (isActive !== undefined) updates.isActive = Boolean(isActive);

    // Handle specifications
    if (specifications !== undefined) {
      try {
        const parsedSpecs = typeof specifications === 'string' ? JSON.parse(specifications) : specifications;
        updates.specifications = JSON.stringify(parsedSpecs);
      } catch (error) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_SPECIFICATIONS',
            message: 'Specifications must be valid JSON'
          }
        });
      }
    }

    // Handle new image upload
    if (req.file) {
      let currentImages = [];
      try {
        currentImages = JSON.parse(product.images || '[]');
      } catch (error) {
        currentImages = [];
      }
      
      currentImages.push(`/uploads/products/${req.file.filename}`);
      updates.images = JSON.stringify(currentImages);
    }

    await product.update(updates);

    res.json({
      success: true,
      data: {
        product: product.toJSON(),
        message: 'Product updated successfully'
      }
    });

  } catch (error) {
    console.error('Product update error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'PRODUCT_UPDATE_FAILED',
        message: 'Failed to update product'
      }
    });
  }
});

// Delete product
router.delete('/products/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!validateQuantity(id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PRODUCT_ID',
          message: 'Invalid product ID'
        }
      });
    }

    const product = await Product.findById(parseInt(id));
    if (!product) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'PRODUCT_NOT_FOUND',
          message: 'Product not found'
        }
      });
    }

    // Soft delete by setting isActive to false
    await product.update({ isActive: false });

    res.json({
      success: true,
      data: {
        message: 'Product deleted successfully'
      }
    });

  } catch (error) {
    console.error('Product deletion error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'PRODUCT_DELETION_FAILED',
        message: 'Failed to delete product'
      }
    });
  }
});

// User Management Endpoints

// Get all users
router.get('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { search, isAdmin, limit } = req.query;

    const filters = {};
    if (search) filters.search = search;
    if (isAdmin !== undefined) filters.isAdmin = isAdmin === 'true';
    if (limit) filters.limit = parseInt(limit);

    const users = await User.findAll(filters);

    res.json({
      success: true,
      data: {
        users: users.map(user => user.toJSON()),
        count: users.length
      }
    });

  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'USERS_FETCH_FAILED',
        message: 'Failed to fetch users'
      }
    });
  }
});

// Update user admin status
router.put('/users/:id/admin-status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { isAdmin } = req.body;

    if (!validateQuantity(id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_USER_ID',
          message: 'Invalid user ID'
        }
      });
    }

    if (typeof isAdmin !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_ADMIN_STATUS',
          message: 'Admin status must be a boolean'
        }
      });
    }

    const user = await User.findById(parseInt(id));
    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found'
        }
      });
    }

    // Prevent removing admin status from the current user
    if (req.user.id === parseInt(id) && !isAdmin) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CANNOT_REMOVE_OWN_ADMIN',
          message: 'Cannot remove admin status from your own account'
        }
      });
    }

    user.isAdmin = isAdmin;
    await user.save();

    res.json({
      success: true,
      data: {
        user: user.toJSON(),
        message: `User ${isAdmin ? 'granted' : 'revoked'} admin privileges`
      }
    });

  } catch (error) {
    console.error('User admin status update error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'USER_ADMIN_UPDATE_FAILED',
        message: 'Failed to update user admin status'
      }
    });
  }
});

// Get user details with order history
router.get('/users/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!validateQuantity(id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_USER_ID',
          message: 'Invalid user ID'
        }
      });
    }

    const user = await User.findById(parseInt(id));
    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found'
        }
      });
    }

    // Get user's order history
    const orders = await Order.findAll({ userId: parseInt(id) });

    res.json({
      success: true,
      data: {
        user: user.toJSON(),
        orders: orders.map(order => order.toJSON()),
        orderCount: orders.length,
        totalSpent: orders.reduce((sum, order) => sum + parseFloat(order.totalAmount || 0), 0)
      }
    });

  } catch (error) {
    console.error('User details fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'USER_DETAILS_FETCH_FAILED',
        message: 'Failed to fetch user details'
      }
    });
  }
});

// ---------------------------------------------------------------------------
// Marketplace: merchant accounts and product submission review
// ---------------------------------------------------------------------------

// Get the submission review queue
router.get('/submissions', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, search, limit } = req.query;

    const submissions = await ProductSubmission.findAll({
      status: status || undefined,
      search: search || undefined,
      limit: limit || undefined
    });

    const summary = await ProductSubmission.getQueueSummary();

    res.json({
      success: true,
      data: {
        submissions: submissions.map(submission => submission.toJSON()),
        summary
      }
    });

  } catch (error) {
    console.error('Submission queue error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SUBMISSION_QUEUE_FAILED',
        message: 'Failed to load submission queue'
      }
    });
  }
});

// Get a single submission
router.get('/submissions/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const submission = await ProductSubmission.findById(parseInt(req.params.id));

    if (!submission) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SUBMISSION_NOT_FOUND',
          message: 'Submission not found'
        }
      });
    }

    res.json({
      success: true,
      data: { submission: submission.toJSON() }
    });

  } catch (error) {
    console.error('Submission fetch error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SUBMISSION_FETCH_FAILED',
        message: 'Failed to load submission'
      }
    });
  }
});

// Approve a submission and publish it to the live catalogue
router.put('/submissions/:id/approve', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { notes, icon } = req.body;
    const submission = await ProductSubmission.findById(parseInt(req.params.id));

    if (!submission) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SUBMISSION_NOT_FOUND',
          message: 'Submission not found'
        }
      });
    }

    if (submission.status === 'approved') {
      return res.status(409).json({
        success: false,
        error: {
          code: 'ALREADY_APPROVED',
          message: 'This submission has already been published'
        }
      });
    }

    // Publish as a live product owned by the submitting merchant
    const product = await Product.create({
      name: submission.name,
      description: submission.description,
      price: submission.price,
      category: submission.category,
      icon: icon || 'fas fa-cube',
      images: JSON.stringify(submission.getImages()),
      specifications: JSON.stringify(submission.getSpecifications()),
      inventory: submission.inventory || 0,
      isActive: true,
      merchantId: submission.merchantId
    });

    await submission.review({
      status: 'approved',
      reviewerId: req.user.id,
      notes: notes || null,
      productId: product.id
    });

    // A merchant's first approved listing confirms the account
    const merchant = await Merchant.findById(submission.merchantId);
    if (merchant && merchant.status === 'pending') {
      await merchant.setStatus('approved');
    }

    res.json({
      success: true,
      data: {
        submission: (await ProductSubmission.findById(submission.id)).toJSON(),
        product: product.toJSON(),
        message: `${product.name} is now live in the store`
      }
    });

  } catch (error) {
    console.error('Submission approval error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SUBMISSION_APPROVAL_FAILED',
        message: 'Failed to approve submission'
      }
    });
  }
});

// Reject a submission with feedback for the merchant
router.put('/submissions/:id/reject', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { notes } = req.body;

    if (!validateRequired(notes)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'NOTES_REQUIRED',
          message: 'Please explain why the submission was rejected so the seller can fix it'
        }
      });
    }

    const submission = await ProductSubmission.findById(parseInt(req.params.id));

    if (!submission) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SUBMISSION_NOT_FOUND',
          message: 'Submission not found'
        }
      });
    }

    if (submission.status === 'approved') {
      return res.status(409).json({
        success: false,
        error: {
          code: 'ALREADY_APPROVED',
          message: 'This submission is already live. Deactivate the product instead.'
        }
      });
    }

    await submission.review({
      status: 'rejected',
      reviewerId: req.user.id,
      notes: String(notes).trim()
    });

    res.json({
      success: true,
      data: {
        submission: (await ProductSubmission.findById(submission.id)).toJSON(),
        message: 'Submission rejected and feedback sent to the seller'
      }
    });

  } catch (error) {
    console.error('Submission rejection error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SUBMISSION_REJECTION_FAILED',
        message: 'Failed to reject submission'
      }
    });
  }
});

// List merchant accounts
router.get('/merchants', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, search } = req.query;

    const merchants = await Merchant.findAll({
      status: status || undefined,
      search: search || undefined
    });

    const merchantsWithStats = await Promise.all(
      merchants.map(async (merchant) => ({
        ...merchant.toJSON(),
        stats: await merchant.getStats()
      }))
    );

    res.json({
      success: true,
      data: {
        merchants: merchantsWithStats,
        summary: {
          total: merchants.length,
          pending: merchants.filter(m => m.status === 'pending').length,
          approved: merchants.filter(m => m.status === 'approved').length,
          suspended: merchants.filter(m => m.status === 'suspended').length
        }
      }
    });

  } catch (error) {
    console.error('Merchant list error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'MERCHANT_LIST_FAILED',
        message: 'Failed to load merchants'
      }
    });
  }
});

// Approve, suspend, or reset a merchant account
router.put('/merchants/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    if (!Merchant.VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_STATUS',
          message: `Status must be one of: ${Merchant.VALID_STATUSES.join(', ')}`
        }
      });
    }

    const merchant = await Merchant.findById(parseInt(req.params.id));
    if (!merchant) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'MERCHANT_NOT_FOUND',
          message: 'Merchant not found'
        }
      });
    }

    await merchant.setStatus(status);

    res.json({
      success: true,
      data: {
        merchant: merchant.toJSON(),
        message: `${merchant.businessName} is now ${status}`
      }
    });

  } catch (error) {
    console.error('Merchant status error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'MERCHANT_STATUS_FAILED',
        message: 'Failed to update merchant status'
      }
    });
  }
});

module.exports = router;