const database = require('../config/database');

const VALID_STATUSES = ['pending', 'approved', 'rejected'];

// Parse a column that stores JSON, tolerating legacy/plain values.
function parseJSON(value, fallback) {
  if (!value) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallback;
  }
}

class ProductSubmission {
  constructor(data = {}) {
    this.id = data.id;
    this.merchantId = data.merchant_id !== undefined ? data.merchant_id : data.merchantId;
    this.name = data.name;
    this.description = data.description;
    this.price = data.price;
    this.category = data.category;
    this.inventory = data.inventory;
    this.sku = data.sku;
    this.images = data.images; // stored as a JSON string
    this.specifications = data.specifications; // stored as a JSON string
    this.status = data.status || 'pending';
    this.reviewNotes = data.review_notes !== undefined ? data.review_notes : data.reviewNotes;
    this.reviewedBy = data.reviewed_by !== undefined ? data.reviewed_by : data.reviewedBy;
    this.reviewedAt = data.reviewed_at !== undefined ? data.reviewed_at : data.reviewedAt;
    this.productId = data.product_id !== undefined ? data.product_id : data.productId;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;

    // Populated by joined queries only
    this.merchantName = data.merchant_name || null;
    this.merchantEmail = data.merchant_email || null;
    this.merchantStatus = data.merchant_status || null;
  }

  async save() {
    try {
      if (this.id) {
        const result = await database.run(`
          UPDATE product_submissions
          SET name = ?, description = ?, price = ?, category = ?, inventory = ?,
              sku = ?, images = ?, specifications = ?, status = ?, review_notes = ?,
              reviewed_by = ?, reviewed_at = ?, product_id = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `, [
          this.name, this.description, this.price, this.category, this.inventory,
          this.sku, this.images, this.specifications, this.status, this.reviewNotes,
          this.reviewedBy, this.reviewedAt, this.productId, this.id
        ]);
        return result.changes > 0;
      }

      const result = await database.run(`
        INSERT INTO product_submissions
          (merchant_id, name, description, price, category, inventory, sku, images, specifications, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        this.merchantId, this.name, this.description, this.price, this.category,
        this.inventory, this.sku, this.images, this.specifications, this.status || 'pending'
      ]);
      this.id = result.id;
      return true;
    } catch (error) {
      throw new Error(`Failed to save submission: ${error.message}`);
    }
  }

  static async create(submissionData) {
    const submission = new ProductSubmission(submissionData);
    await submission.save();
    return submission;
  }

  static get BASE_QUERY() {
    return `
      SELECT s.*,
             m.business_name AS merchant_name,
             m.contact_email AS merchant_email,
             m.status AS merchant_status
      FROM product_submissions s
      LEFT JOIN merchants m ON s.merchant_id = m.id`;
  }

  static async findById(id) {
    try {
      const row = await database.get(`${ProductSubmission.BASE_QUERY} WHERE s.id = ?`, [id]);
      return row ? new ProductSubmission(row) : null;
    } catch (error) {
      throw new Error(`Failed to find submission: ${error.message}`);
    }
  }

  static async findAll(filters = {}) {
    try {
      let sql = `${ProductSubmission.BASE_QUERY} WHERE 1=1`;
      const params = [];

      if (filters.merchantId) {
        sql += ' AND s.merchant_id = ?';
        params.push(filters.merchantId);
      }

      if (filters.status) {
        sql += ' AND s.status = ?';
        params.push(filters.status);
      }

      if (filters.search) {
        sql += ' AND (s.name LIKE ? OR m.business_name LIKE ?)';
        params.push(`%${filters.search}%`, `%${filters.search}%`);
      }

      // Pending submissions first, then newest, so the review queue is actionable
      sql += ` ORDER BY CASE s.status WHEN 'pending' THEN 0 ELSE 1 END, s.created_at DESC`;

      if (filters.limit) {
        sql += ' LIMIT ?';
        params.push(parseInt(filters.limit));
      }

      const rows = await database.all(sql, params);
      return rows.map(row => new ProductSubmission(row));
    } catch (error) {
      throw new Error(`Failed to fetch submissions: ${error.message}`);
    }
  }

  // Counts for the admin review queue
  static async getQueueSummary() {
    try {
      const summary = await database.get(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
          SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
        FROM product_submissions
      `);

      return {
        total: summary.total || 0,
        pending: summary.pending || 0,
        approved: summary.approved || 0,
        rejected: summary.rejected || 0
      };
    } catch (error) {
      throw new Error(`Failed to summarize submissions: ${error.message}`);
    }
  }

  // Record a review decision. `productId` is set when a submission goes live.
  async review({ status, reviewerId, notes = null, productId = null }) {
    if (!VALID_STATUSES.includes(status)) {
      throw new Error(`Invalid submission status: ${status}`);
    }
    try {
      const result = await database.run(`
        UPDATE product_submissions
        SET status = ?, review_notes = ?, reviewed_by = ?,
            reviewed_at = CURRENT_TIMESTAMP, product_id = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [status, notes, reviewerId, productId || this.productId || null, this.id]);

      if (result.changes > 0) {
        this.status = status;
        this.reviewNotes = notes;
        this.reviewedBy = reviewerId;
        if (productId) this.productId = productId;
        return true;
      }
      return false;
    } catch (error) {
      throw new Error(`Failed to review submission: ${error.message}`);
    }
  }

  async delete() {
    try {
      const result = await database.run('DELETE FROM product_submissions WHERE id = ?', [this.id]);
      return result.changes > 0;
    } catch (error) {
      throw new Error(`Failed to delete submission: ${error.message}`);
    }
  }

  getImages() {
    return parseJSON(this.images, []);
  }

  getSpecifications() {
    return parseJSON(this.specifications, {});
  }

  isPending() {
    return this.status === 'pending';
  }

  toJSON() {
    return {
      id: this.id,
      merchantId: this.merchantId,
      merchantName: this.merchantName,
      merchantEmail: this.merchantEmail,
      merchantStatus: this.merchantStatus,
      name: this.name,
      description: this.description,
      price: this.price,
      category: this.category,
      inventory: this.inventory,
      sku: this.sku,
      images: this.getImages(),
      specifications: this.getSpecifications(),
      status: this.status,
      reviewNotes: this.reviewNotes,
      reviewedBy: this.reviewedBy,
      reviewedAt: this.reviewedAt,
      productId: this.productId,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

ProductSubmission.VALID_STATUSES = VALID_STATUSES;

module.exports = ProductSubmission;
