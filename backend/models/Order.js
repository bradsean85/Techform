const database = require('../config/database');
const Product = require('./Product');
const User = require('./User');

class Order {
  constructor(data = {}) {
    this.id = data.id;
    this.userId = data.user_id;
    this.totalAmount = data.total_amount;
    this.status = data.status;
    this.shippingAddress = data.shipping_address;
    this.paymentMethod = data.payment_method;
    this.paymentStatus = data.payment_status;
    this.trackingNumber = data.tracking_number;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
    this.items = [];
  }

  // Create new order
  static async create(orderData) {
    try {
      // Validate required fields
      if (!orderData.userId || !orderData.items || !orderData.shippingAddress) {
        throw new Error('Missing required order data');
      }

      // Calculate total amount
      let totalAmount = 0;
      const orderItems = [];

      // Validate items and calculate total
      for (const item of orderData.items) {
        const product = await Product.findById(item.productId);
        if (!product || !product.isActive) {
          throw new Error(`Product ${item.productId} not found or inactive`);
        }

        // Check inventory
        if (item.quantity > product.inventory) {
          throw new Error(`Insufficient inventory for product ${product.name}`);
        }

        const itemTotal = product.price * item.quantity;
        totalAmount += itemTotal;

        orderItems.push({
          productId: item.productId,
          quantity: item.quantity,
          price: product.price,
          productSnapshot: JSON.stringify(product.toJSON())
        });
      }

      // Create order
      const result = await database.run(`
        INSERT INTO orders (user_id, total_amount, status, shipping_address, payment_method, payment_status)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        orderData.userId,
        totalAmount,
        orderData.status || 'pending',
        JSON.stringify(orderData.shippingAddress),
        orderData.paymentMethod || null,
        orderData.paymentStatus || 'pending'
      ]);

      const orderId = result.id;

      // Create order items and reduce inventory
      for (const item of orderItems) {
        await database.run(`
          INSERT INTO order_items (order_id, product_id, quantity, price, product_snapshot)
          VALUES (?, ?, ?, ?, ?)
        `, [orderId, item.productId, item.quantity, item.price, item.productSnapshot]);

        // Reduce product inventory
        const product = await Product.findById(item.productId);
        const inventoryReduced = await product.reduceInventory(item.quantity);
        
        if (!inventoryReduced) {
          // Rollback the order if inventory reduction fails
          await database.run('DELETE FROM orders WHERE id = ?', [orderId]);
          await database.run('DELETE FROM order_items WHERE order_id = ?', [orderId]);
          throw new Error(`Failed to reduce inventory for product ${product.name}. Order cancelled.`);
        }
      }

      // Load and return the created order
      return await Order.findById(orderId);
    } catch (error) {
      throw new Error(`Failed to create order: ${error.message}`);
    }
  }

  // Find order by ID
  static async findById(id) {
    try {
      const row = await database.get('SELECT * FROM orders WHERE id = ?', [id]);
      if (!row) return null;

      const order = new Order(row);
      await order.loadItems();
      return order;
    } catch (error) {
      throw new Error(`Failed to find order: ${error.message}`);
    }
  }

  // Find orders by user ID
  static async findByUserId(userId, filters = {}) {
    try {
      let sql = 'SELECT * FROM orders WHERE user_id = ?';
      const params = [userId];

      if (filters.status) {
        sql += ' AND status = ?';
        params.push(filters.status);
      }

      if (filters.paymentStatus) {
        sql += ' AND payment_status = ?';
        params.push(filters.paymentStatus);
      }

      sql += ' ORDER BY created_at DESC';

      if (filters.limit) {
        sql += ' LIMIT ?';
        params.push(filters.limit);
      }

      const rows = await database.all(sql, params);
      const orders = [];

      for (const row of rows) {
        const order = new Order(row);
        await order.loadItems();
        orders.push(order);
      }

      return orders;
    } catch (error) {
      throw new Error(`Failed to find orders by user: ${error.message}`);
    }
  }

  // Find all orders (admin)
  static async findAll(filters = {}) {
    try {
      let sql = 'SELECT * FROM orders WHERE 1=1';
      const params = [];

      if (filters.status) {
        sql += ' AND status = ?';
        params.push(filters.status);
      }

      if (filters.paymentStatus) {
        sql += ' AND payment_status = ?';
        params.push(filters.paymentStatus);
      }

      if (filters.dateFrom) {
        sql += ' AND created_at >= ?';
        params.push(filters.dateFrom);
      }

      if (filters.dateTo) {
        sql += ' AND created_at <= ?';
        params.push(filters.dateTo);
      }

      sql += ' ORDER BY created_at DESC';

      if (filters.limit) {
        sql += ' LIMIT ?';
        params.push(filters.limit);
      }

      const rows = await database.all(sql, params);
      const orders = [];

      for (const row of rows) {
        const order = new Order(row);
        await order.loadItems();
        orders.push(order);
      }

      return orders;
    } catch (error) {
      throw new Error(`Failed to find all orders: ${error.message}`);
    }
  }

  // Load order items
  async loadItems() {
    try {
      const rows = await database.all(`
        SELECT oi.*, p.name, p.icon
        FROM order_items oi
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
        ORDER BY oi.id ASC
      `, [this.id]);

      this.items = rows.map(row => ({
        id: row.id,
        productId: row.product_id,
        quantity: row.quantity,
        price: row.price,
        productSnapshot: row.product_snapshot ? JSON.parse(row.product_snapshot) : null,
        product: {
          name: row.name,
          icon: row.icon
        }
      }));
    } catch (error) {
      throw new Error(`Failed to load order items: ${error.message}`);
    }
  }

  // Update order status
  async updateStatus(status) {
    try {
      const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
      if (!validStatuses.includes(status)) {
        throw new Error('Invalid order status');
      }

      const result = await database.run(`
        UPDATE orders 
        SET status = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `, [status, this.id]);

      if (result.changes > 0) {
        this.status = status;
        return true;
      }
      return false;
    } catch (error) {
      throw new Error(`Failed to update order status: ${error.message}`);
    }
  }

  // Update payment status
  async updatePaymentStatus(paymentStatus) {
    try {
      const validStatuses = ['pending', 'processing', 'completed', 'failed', 'refunded'];
      if (!validStatuses.includes(paymentStatus)) {
        throw new Error('Invalid payment status');
      }

      const result = await database.run(`
        UPDATE orders 
        SET payment_status = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `, [paymentStatus, this.id]);

      if (result.changes > 0) {
        this.paymentStatus = paymentStatus;
        return true;
      }
      return false;
    } catch (error) {
      throw new Error(`Failed to update payment status: ${error.message}`);
    }
  }

  // Add tracking number
  async addTrackingNumber(trackingNumber) {
    try {
      const result = await database.run(`
        UPDATE orders 
        SET tracking_number = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `, [trackingNumber, this.id]);

      if (result.changes > 0) {
        this.trackingNumber = trackingNumber;
        return true;
      }
      return false;
    } catch (error) {
      throw new Error(`Failed to add tracking number: ${error.message}`);
    }
  }

  // Cancel order
  async cancel() {
    try {
      if (this.status === 'cancelled') {
        throw new Error('Order is already cancelled');
      }

      if (['shipped', 'delivered'].includes(this.status)) {
        throw new Error('Cannot cancel shipped or delivered order');
      }

      // Restore inventory for cancelled orders
      await this.loadItems(); // Ensure items are loaded
      for (const item of this.items) {
        const product = await Product.findById(item.productId);
        if (product) {
          const newInventory = product.inventory + item.quantity;
          await product.updateInventory(newInventory);
          console.log(`Restored ${item.quantity} units to product ${product.name}. New inventory: ${newInventory}`);
        }
      }

      await this.updateStatus('cancelled');
      return true;
    } catch (error) {
      throw new Error(`Failed to cancel order: ${error.message}`);
    }
  }

  // Process payment completion (reduces inventory if not already done)
  async processPaymentCompletion() {
    try {
      if (this.paymentStatus === 'completed') {
        return true; // Already processed
      }

      // Update payment status
      await this.updatePaymentStatus('completed');
      
      // Update order status to confirmed if still pending
      if (this.status === 'pending') {
        await this.updateStatus('confirmed');
      }

      return true;
    } catch (error) {
      throw new Error(`Failed to process payment completion: ${error.message}`);
    }
  }

  // Get comprehensive sales analytics with date range filtering
  static async getSalesAnalytics(filters = {}, period = 'daily') {
    try {
      let dateFilter = '';
      const params = [];

      if (filters.dateFrom) {
        dateFilter += ' AND created_at >= ?';
        params.push(filters.dateFrom);
      }

      if (filters.dateTo) {
        dateFilter += ' AND created_at <= ?';
        params.push(filters.dateTo);
      }

      // Total sales summary
      const totalSales = await database.get(`
        SELECT 
          COUNT(*) as order_count,
          SUM(total_amount) as total_revenue,
          AVG(total_amount) as average_order_value,
          COUNT(DISTINCT user_id) as unique_customers
        FROM orders 
        WHERE payment_status = 'completed'${dateFilter}
      `, params);

      // Sales by status
      const salesByStatus = await database.all(`
        SELECT status, COUNT(*) as count, SUM(total_amount) as revenue
        FROM orders 
        WHERE 1=1${dateFilter}
        GROUP BY status
        ORDER BY count DESC
      `, params);

      // Sales by payment status
      const salesByPaymentStatus = await database.all(`
        SELECT payment_status, COUNT(*) as count, SUM(total_amount) as revenue
        FROM orders 
        WHERE 1=1${dateFilter}
        GROUP BY payment_status
        ORDER BY count DESC
      `, params);

      // Sales trend over time
      let dateFormat;
      switch (period) {
        case 'hourly':
          dateFormat = "strftime('%Y-%m-%d %H:00', created_at)";
          break;
        case 'weekly':
          dateFormat = "strftime('%Y-W%W', created_at)";
          break;
        case 'monthly':
          dateFormat = "strftime('%Y-%m', created_at)";
          break;
        default: // daily
          dateFormat = "strftime('%Y-%m-%d', created_at)";
      }

      const salesTrend = await database.all(`
        SELECT 
          ${dateFormat} as period,
          COUNT(*) as order_count,
          SUM(total_amount) as revenue,
          AVG(total_amount) as avg_order_value
        FROM orders 
        WHERE payment_status = 'completed'${dateFilter}
        GROUP BY ${dateFormat}
        ORDER BY period ASC
      `, params);

      return {
        summary: totalSales || { order_count: 0, total_revenue: 0, average_order_value: 0, unique_customers: 0 },
        salesByStatus,
        salesByPaymentStatus,
        salesTrend,
        period
      };
    } catch (error) {
      throw new Error(`Failed to get sales analytics: ${error.message}`);
    }
  }

  // Get revenue analytics with charts data
  static async getRevenueAnalytics(filters = {}, period = 'daily') {
    try {
      let dateFilter = '';
      const params = [];

      if (filters.dateFrom) {
        dateFilter += ' AND created_at >= ?';
        params.push(filters.dateFrom);
      }

      if (filters.dateTo) {
        dateFilter += ' AND created_at <= ?';
        params.push(filters.dateTo);
      }

      let dateFormat;
      switch (period) {
        case 'hourly':
          dateFormat = "strftime('%Y-%m-%d %H:00', created_at)";
          break;
        case 'weekly':
          dateFormat = "strftime('%Y-W%W', created_at)";
          break;
        case 'monthly':
          dateFormat = "strftime('%Y-%m', created_at)";
          break;
        default: // daily
          dateFormat = "strftime('%Y-%m-%d', created_at)";
      }

      // Revenue trend
      const revenueTrend = await database.all(`
        SELECT 
          ${dateFormat} as period,
          SUM(total_amount) as revenue,
          COUNT(*) as order_count,
          AVG(total_amount) as avg_order_value
        FROM orders 
        WHERE payment_status = 'completed'${dateFilter}
        GROUP BY ${dateFormat}
        ORDER BY period ASC
      `, params);

      // Revenue by category
      const revenueByCategory = await database.all(`
        SELECT 
          p.category,
          SUM(oi.quantity * oi.price) as revenue,
          SUM(oi.quantity) as units_sold,
          COUNT(DISTINCT o.id) as order_count
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE o.payment_status = 'completed'${dateFilter}
        GROUP BY p.category
        ORDER BY revenue DESC
      `, params);

      // Monthly comparison (current vs previous period)
      const currentPeriodRevenue = await database.get(`
        SELECT SUM(total_amount) as revenue
        FROM orders 
        WHERE payment_status = 'completed'${dateFilter}
      `, params);

      return {
        revenueTrend,
        revenueByCategory,
        currentPeriodRevenue: currentPeriodRevenue?.revenue || 0,
        period
      };
    } catch (error) {
      throw new Error(`Failed to get revenue analytics: ${error.message}`);
    }
  }

  // Get product performance analytics
  static async getProductPerformanceAnalytics(filters = {}, limit = 10) {
    try {
      let dateFilter = '';
      const params = [];

      if (filters.dateFrom) {
        dateFilter += ' AND o.created_at >= ?';
        params.push(filters.dateFrom);
      }

      if (filters.dateTo) {
        dateFilter += ' AND o.created_at <= ?';
        params.push(filters.dateTo);
      }

      // Best selling products by quantity
      const bestSellingProducts = await database.all(`
        SELECT 
          oi.product_id,
          p.name,
          p.category,
          p.price,
          SUM(oi.quantity) as total_sold,
          SUM(oi.quantity * oi.price) as total_revenue,
          COUNT(DISTINCT o.id) as order_count,
          AVG(oi.price) as avg_selling_price
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE o.payment_status = 'completed'${dateFilter}
        GROUP BY oi.product_id, p.name, p.category, p.price
        ORDER BY total_sold DESC
        LIMIT ?
      `, [...params, limit]);

      // Top revenue generating products
      const topRevenueProducts = await database.all(`
        SELECT 
          oi.product_id,
          p.name,
          p.category,
          p.price,
          SUM(oi.quantity) as total_sold,
          SUM(oi.quantity * oi.price) as total_revenue,
          COUNT(DISTINCT o.id) as order_count
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE o.payment_status = 'completed'${dateFilter}
        GROUP BY oi.product_id, p.name, p.category, p.price
        ORDER BY total_revenue DESC
        LIMIT ?
      `, [...params, limit]);

      // Products with low performance (least sold)
      const lowPerformingProducts = await database.all(`
        SELECT 
          p.id as product_id,
          p.name,
          p.category,
          p.price,
          p.inventory,
          COALESCE(SUM(oi.quantity), 0) as total_sold,
          COALESCE(SUM(oi.quantity * oi.price), 0) as total_revenue
        FROM products p
        LEFT JOIN order_items oi ON p.id = oi.product_id
        LEFT JOIN orders o ON oi.order_id = o.id AND o.payment_status = 'completed'${dateFilter ? ' AND o.created_at >= ? AND o.created_at <= ?' : ''}
        WHERE p.is_active = 1
        GROUP BY p.id, p.name, p.category, p.price, p.inventory
        ORDER BY total_sold ASC
        LIMIT ?
      `, [...(dateFilter ? params : []), limit]);

      return {
        bestSellingProducts,
        topRevenueProducts,
        lowPerformingProducts
      };
    } catch (error) {
      throw new Error(`Failed to get product performance analytics: ${error.message}`);
    }
  }

  // Get customer insights and analytics
  static async getCustomerInsights(filters = {}, limit = 10) {
    try {
      let dateFilter = '';
      const params = [];

      if (filters.dateFrom) {
        dateFilter += ' AND created_at >= ?';
        params.push(filters.dateFrom);
      }

      if (filters.dateTo) {
        dateFilter += ' AND created_at <= ?';
        params.push(filters.dateTo);
      }

      // Top customers by revenue
      const topCustomers = await database.all(`
        SELECT 
          o.user_id,
          u.email,
          u.first_name,
          u.last_name,
          COUNT(*) as order_count,
          SUM(o.total_amount) as total_spent,
          AVG(o.total_amount) as avg_order_value,
          MAX(o.created_at) as last_order_date
        FROM orders o
        LEFT JOIN users u ON o.user_id = u.id
        WHERE o.payment_status = 'completed'${dateFilter}
        GROUP BY o.user_id, u.email, u.first_name, u.last_name
        ORDER BY total_spent DESC
        LIMIT ?
      `, [...params, limit]);

      // Customer acquisition over time
      const customerAcquisition = await database.all(`
        SELECT 
          strftime('%Y-%m', created_at) as month,
          COUNT(*) as new_customers
        FROM users
        WHERE 1=1${dateFilter}
        GROUP BY strftime('%Y-%m', created_at)
        ORDER BY month ASC
      `, params);

      // Customer order frequency
      const orderFrequency = await database.all(`
        SELECT 
          order_count,
          COUNT(*) as customer_count
        FROM (
          SELECT 
            user_id,
            COUNT(*) as order_count
          FROM orders
          WHERE payment_status = 'completed'${dateFilter}
          GROUP BY user_id
        ) customer_orders
        GROUP BY order_count
        ORDER BY order_count ASC
      `, params);

      // Customer lifetime value segments
      const customerSegments = await database.all(`
        SELECT 
          CASE 
            WHEN total_spent >= 1000 THEN 'High Value'
            WHEN total_spent >= 500 THEN 'Medium Value'
            WHEN total_spent >= 100 THEN 'Low Value'
            ELSE 'New Customer'
          END as segment,
          COUNT(*) as customer_count,
          AVG(total_spent) as avg_lifetime_value
        FROM (
          SELECT 
            user_id,
            SUM(total_amount) as total_spent
          FROM orders
          WHERE payment_status = 'completed'${dateFilter}
          GROUP BY user_id
        ) customer_totals
        GROUP BY segment
        ORDER BY avg_lifetime_value DESC
      `, params);

      return {
        topCustomers,
        customerAcquisition,
        orderFrequency,
        customerSegments
      };
    } catch (error) {
      throw new Error(`Failed to get customer insights: ${error.message}`);
    }
  }

  // Generate comprehensive sales report for export
  static async generateSalesReport(filters = {}) {
    try {
      let dateFilter = '';
      const params = [];

      if (filters.dateFrom) {
        dateFilter += ' AND o.created_at >= ?';
        params.push(filters.dateFrom);
      }

      if (filters.dateTo) {
        dateFilter += ' AND o.created_at <= ?';
        params.push(filters.dateTo);
      }

      const salesReport = await database.all(`
        SELECT 
          o.id as order_id,
          o.created_at as order_date,
          o.status,
          o.payment_status,
          o.total_amount,
          u.email as customer_email,
          u.first_name,
          u.last_name,
          oi.product_id,
          p.name as product_name,
          p.category,
          oi.quantity,
          oi.price as unit_price,
          (oi.quantity * oi.price) as line_total
        FROM orders o
        LEFT JOIN users u ON o.user_id = u.id
        LEFT JOIN order_items oi ON o.id = oi.order_id
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE 1=1${dateFilter}
        ORDER BY o.created_at DESC
      `, params);

      return {
        report: salesReport,
        summary: {
          totalOrders: [...new Set(salesReport.map(r => r.order_id))].length,
          totalRevenue: salesReport.reduce((sum, r) => sum + parseFloat(r.line_total || 0), 0),
          dateRange: {
            from: filters.dateFrom || null,
            to: filters.dateTo || null
          }
        }
      };
    } catch (error) {
      throw new Error(`Failed to generate sales report: ${error.message}`);
    }
  }

  // Convert report data to CSV format
  static convertToCSV(reportData) {
    if (!reportData.report || reportData.report.length === 0) {
      return 'No data available';
    }

    const headers = Object.keys(reportData.report[0]);
    const csvHeaders = headers.join(',');
    
    const csvRows = reportData.report.map(row => {
      return headers.map(header => {
        const value = row[header];
        // Escape commas and quotes in CSV
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value || '';
      }).join(',');
    });

    return [csvHeaders, ...csvRows].join('\n');
  }

  // Get user information
  async getUser() {
    try {
      return await User.findById(this.userId);
    } catch (error) {
      throw new Error(`Failed to get order user: ${error.message}`);
    }
  }

  // Convert to JSON (for API responses)
  toJSON() {
    return {
      id: this.id,
      userId: this.userId,
      totalAmount: this.totalAmount,
      status: this.status,
      shippingAddress: this.shippingAddress ? JSON.parse(this.shippingAddress) : null,
      paymentMethod: this.paymentMethod,
      paymentStatus: this.paymentStatus,
      trackingNumber: this.trackingNumber,
      items: this.items,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = Order;