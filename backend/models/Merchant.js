const database = require('../config/database');

const VALID_STATUSES = ['pending', 'approved', 'suspended'];

class Merchant {
  constructor(data = {}) {
    this.id = data.id;
    this.userId = data.user_id !== undefined ? data.user_id : data.userId;
    this.businessName = data.business_name || data.businessName;
    this.contactEmail = data.contact_email || data.contactEmail;
    this.contactPhone = data.contact_phone || data.contactPhone;
    this.website = data.website;
    this.description = data.description;
    this.status = data.status || 'pending';
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;

    // Populated by joined queries only
    this.ownerEmail = data.owner_email || null;
    this.ownerName = data.owner_name || null;
  }

  // Create or update the merchant profile
  async save() {
    try {
      if (this.id) {
        const result = await database.run(`
          UPDATE merchants
          SET business_name = ?, contact_email = ?, contact_phone = ?,
              website = ?, description = ?, status = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `, [
          this.businessName, this.contactEmail, this.contactPhone,
          this.website, this.description, this.status, this.id
        ]);
        return result.changes > 0;
      }

      const result = await database.run(`
        INSERT INTO merchants (user_id, business_name, contact_email, contact_phone, website, description, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        this.userId, this.businessName, this.contactEmail, this.contactPhone,
        this.website, this.description, this.status
      ]);
      this.id = result.id;
      return true;
    } catch (error) {
      throw new Error(`Failed to save merchant: ${error.message}`);
    }
  }

  static async create(merchantData) {
    const merchant = new Merchant(merchantData);
    await merchant.save();
    return merchant;
  }

  static async findById(id) {
    try {
      const row = await database.get(`
        SELECT m.*, u.email AS owner_email, u.first_name || ' ' || u.last_name AS owner_name
        FROM merchants m
        LEFT JOIN users u ON m.user_id = u.id
        WHERE m.id = ?
      `, [id]);
      return row ? new Merchant(row) : null;
    } catch (error) {
      throw new Error(`Failed to find merchant: ${error.message}`);
    }
  }

  static async findByUserId(userId) {
    try {
      const row = await database.get(`
        SELECT m.*, u.email AS owner_email, u.first_name || ' ' || u.last_name AS owner_name
        FROM merchants m
        LEFT JOIN users u ON m.user_id = u.id
        WHERE m.user_id = ?
      `, [userId]);
      return row ? new Merchant(row) : null;
    } catch (error) {
      throw new Error(`Failed to find merchant by user: ${error.message}`);
    }
  }

  static async findAll(filters = {}) {
    try {
      let sql = `
        SELECT m.*, u.email AS owner_email, u.first_name || ' ' || u.last_name AS owner_name
        FROM merchants m
        LEFT JOIN users u ON m.user_id = u.id
        WHERE 1=1`;
      const params = [];

      if (filters.status) {
        sql += ' AND m.status = ?';
        params.push(filters.status);
      }

      if (filters.search) {
        sql += ' AND (m.business_name LIKE ? OR m.contact_email LIKE ?)';
        params.push(`%${filters.search}%`, `%${filters.search}%`);
      }

      sql += ' ORDER BY m.created_at DESC';

      if (filters.limit) {
        sql += ' LIMIT ?';
        params.push(parseInt(filters.limit));
      }

      const rows = await database.all(sql, params);
      return rows.map(row => new Merchant(row));
    } catch (error) {
      throw new Error(`Failed to fetch merchants: ${error.message}`);
    }
  }

  // Update review status (approved / suspended / pending)
  async setStatus(status) {
    if (!VALID_STATUSES.includes(status)) {
      throw new Error(`Invalid merchant status: ${status}`);
    }
    try {
      const result = await database.run(`
        UPDATE merchants
        SET status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [status, this.id]);

      if (result.changes > 0) {
        this.status = status;
        return true;
      }
      return false;
    } catch (error) {
      throw new Error(`Failed to update merchant status: ${error.message}`);
    }
  }

  // Submission and catalog counts for the merchant dashboard
  async getStats() {
    try {
      const submissions = await database.get(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
          SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
        FROM product_submissions
        WHERE merchant_id = ?
      `, [this.id]);

      const live = await database.get(`
        SELECT COUNT(*) AS live_products
        FROM products
        WHERE merchant_id = ? AND is_active = 1
      `, [this.id]);

      return {
        totalSubmissions: submissions.total || 0,
        pendingSubmissions: submissions.pending || 0,
        approvedSubmissions: submissions.approved || 0,
        rejectedSubmissions: submissions.rejected || 0,
        liveProducts: live.live_products || 0
      };
    } catch (error) {
      throw new Error(`Failed to get merchant stats: ${error.message}`);
    }
  }

  async delete() {
    try {
      const result = await database.run('DELETE FROM merchants WHERE id = ?', [this.id]);
      return result.changes > 0;
    } catch (error) {
      throw new Error(`Failed to delete merchant: ${error.message}`);
    }
  }

  isApproved() {
    return this.status === 'approved';
  }

  toJSON() {
    return {
      id: this.id,
      userId: this.userId,
      businessName: this.businessName,
      contactEmail: this.contactEmail,
      contactPhone: this.contactPhone,
      website: this.website,
      description: this.description,
      status: this.status,
      ownerEmail: this.ownerEmail,
      ownerName: this.ownerName,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

Merchant.VALID_STATUSES = VALID_STATUSES;

module.exports = Merchant;
