const jwt = require('jsonwebtoken');
const Merchant = require('../models/Merchant');

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ 
      success: false, 
      error: { 
        code: 'NO_TOKEN', 
        message: 'Access token required' 
      } 
    });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret', (err, user) => {
    if (err) {
      return res.status(403).json({ 
        success: false, 
        error: { 
          code: 'INVALID_TOKEN', 
          message: 'Invalid or expired token' 
        } 
      });
    }
    req.user = user;
    next();
  });
};

// Middleware to verify admin role
const requireAdmin = (req, res, next) => {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ 
      success: false, 
      error: { 
        code: 'ADMIN_REQUIRED', 
        message: 'Admin access required' 
      } 
    });
  }
  next();
};

// Middleware that loads the merchant profile for the authenticated user.
// Attaches req.merchant. Must run after authenticateToken.
const loadMerchant = async (req, res, next) => {
  try {
    req.merchant = await Merchant.findByUserId(req.user.id);
    next();
  } catch (error) {
    console.error('Merchant lookup failed:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'MERCHANT_LOOKUP_FAILED',
        message: 'Failed to load merchant account'
      }
    });
  }
};

// Middleware requiring an approved merchant account
const requireMerchant = async (req, res, next) => {
  await loadMerchant(req, res, () => {
    if (!req.merchant) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'MERCHANT_REQUIRED',
          message: 'A merchant account is required for this action'
        }
      });
    }

    if (req.merchant.status === 'suspended') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'MERCHANT_SUSPENDED',
          message: 'Your merchant account has been suspended. Contact support for help.'
        }
      });
    }

    next();
  });
};

module.exports = {
  authenticateToken,
  requireAdmin,
  loadMerchant,
  requireMerchant
};