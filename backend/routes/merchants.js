const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

const User = require('../models/User');
const Merchant = require('../models/Merchant');
const ProductSubmission = require('../models/ProductSubmission');
const { authenticateToken, requireMerchant, loadMerchant } = require('../middleware/auth');
const {
  validateEmail,
  validatePassword,
  validateRequired,
  validatePrice,
  validateQuantity,
  sanitizeString
} = require('../utils/validation');

const MAX_IMAGES = 6;

// Uploaded submission images live separately from the published catalogue so
// unreviewed content is easy to identify and purge.
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/submissions');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'submission-' + uniqueSuffix + path.extname(file.originalname).toLowerCase());
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB per image
    files: MAX_IMAGES
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only image files (jpg, png, gif, webp) are allowed'));
  }
});

// Wrap multer so upload failures return the standard API error envelope
const uploadImages = (req, res, next) => {
  upload.array('images', MAX_IMAGES)(req, res, (err) => {
    if (!err) return next();

    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'Each image must be 5MB or smaller'
      : err.code === 'LIMIT_FILE_COUNT'
        ? `You can upload up to ${MAX_IMAGES} images`
        : err.message || 'Image upload failed';

    res.status(400).json({
      success: false,
      error: { code: 'UPLOAD_FAILED', message }
    });
  });
};

// Remove files that were written to disk before a request failed validation
async function cleanupUploads(files = []) {
  await Promise.all(files.map(async (file) => {
    try {
      await fs.unlink(file.path);
    } catch (error) {
      console.warn('Failed to clean up upload:', file.path, error.message);
    }
  }));
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, isAdmin: Boolean(user.isAdmin) },
    process.env.JWT_SECRET || 'fallback-secret',
    { expiresIn: '24h' }
  );
}

// Validate and normalise the shared submission payload
function parseSubmissionBody(body) {
  const { name, description, price, category, inventory, sku, specifications } = body;

  if (!validateRequired(name) || !validateRequired(description) ||
      !validateRequired(price) || !validateRequired(category)) {
    return { error: { code: 'MISSING_REQUIRED_FIELDS', message: 'Product name, description, price, and category are required' } };
  }

  if (!validatePrice(price) || parseFloat(price) <= 0) {
    return { error: { code: 'INVALID_PRICE', message: 'Price must be a positive number' } };
  }

  if (inventory !== undefined && inventory !== '' && !validateQuantity(inventory)) {
    return { error: { code: 'INVALID_INVENTORY', message: 'Inventory must be zero or a positive whole number' } };
  }

  let parsedSpecs = {};
  if (specifications && String(specifications).trim()) {
    try {
      parsedSpecs = typeof specifications === 'string' ? JSON.parse(specifications) : specifications;
    } catch (error) {
      return { error: { code: 'INVALID_SPECIFICATIONS', message: 'Specifications must be valid JSON, e.g. {"Weight": "1.2kg"}' } };
    }
  }

  return {
    values: {
      name: String(name).trim(),
      description: String(description).trim(),
      price: parseFloat(price),
      category: String(category).trim().toLowerCase(),
      inventory: inventory === undefined || inventory === '' ? 0 : parseInt(inventory),
      sku: sku ? String(sku).trim() : null,
      specifications: JSON.stringify(parsedSpecs)
    }
  };
}

// POST /api/merchants/apply - become a seller.
// Works both for brand new sellers (email + password supplied) and for
// existing shoppers who send a valid auth token.
router.post('/apply', async (req, res) => {
  try {
    const {
      businessName, contactEmail, contactPhone, website, description,
      email, password, firstName, lastName
    } = req.body;

    if (!validateRequired(businessName) || !validateRequired(contactEmail)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Business name and contact email are required' }
      });
    }

    if (!validateEmail(contactEmail)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_EMAIL', message: 'Please provide a valid contact email address' }
      });
    }

    // Resolve the owning user account: existing session, or create one
    let user = null;
    let token = null;

    const authHeader = req.headers['authorization'];
    const existingToken = authHeader && authHeader.split(' ')[1];

    if (existingToken) {
      try {
        const decoded = jwt.verify(existingToken, process.env.JWT_SECRET || 'fallback-secret');
        user = await User.findById(decoded.id);
      } catch (error) {
        // Fall through to the sign-up path below
      }
    }

    if (!user) {
      if (!validateRequired(email) || !validateRequired(password) ||
          !validateRequired(firstName) || !validateRequired(lastName)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Email, password, first name, and last name are required to create a seller account'
          }
        });
      }

      if (!validateEmail(email)) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_EMAIL', message: 'Please provide a valid email address' }
        });
      }

      if (!validatePassword(password)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'WEAK_PASSWORD',
            message: 'Password must be at least 8 characters long and contain both letters and numbers'
          }
        });
      }

      const existingUser = await User.findByEmail(email.toLowerCase());
      if (existingUser) {
        return res.status(409).json({
          success: false,
          error: {
            code: 'USER_EXISTS',
            message: 'An account with this email already exists. Sign in first, then apply to sell.'
          }
        });
      }

      user = await User.create({
        email: sanitizeString(email.toLowerCase()),
        password,
        firstName: sanitizeString(firstName),
        lastName: sanitizeString(lastName),
        phone: contactPhone ? sanitizeString(contactPhone) : null
      });
      token = signToken(user);
    }

    // One merchant profile per user account
    const existingMerchant = await Merchant.findByUserId(user.id);
    if (existingMerchant) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'MERCHANT_EXISTS',
          message: 'This account already has a seller profile'
        }
      });
    }

    const merchant = await Merchant.create({
      userId: user.id,
      businessName: String(businessName).trim(),
      contactEmail: String(contactEmail).trim().toLowerCase(),
      contactPhone: contactPhone ? String(contactPhone).trim() : null,
      website: website ? String(website).trim() : null,
      description: description ? String(description).trim() : null,
      status: 'pending'
    });

    res.status(201).json({
      success: true,
      data: {
        merchant: merchant.toJSON(),
        user: user.toJSON(),
        token,
        message: 'Seller application received. You can start submitting products right away — they go live once reviewed.'
      }
    });

  } catch (error) {
    console.error('Merchant application error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'APPLICATION_FAILED', message: 'Failed to submit seller application. Please try again.' }
    });
  }
});

// GET /api/merchants/me - seller profile plus dashboard stats
router.get('/me', authenticateToken, loadMerchant, async (req, res) => {
  try {
    if (!req.merchant) {
      return res.json({ success: true, data: { merchant: null, stats: null } });
    }

    const stats = await req.merchant.getStats();
    res.json({
      success: true,
      data: { merchant: req.merchant.toJSON(), stats }
    });
  } catch (error) {
    console.error('Merchant profile error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'PROFILE_FAILED', message: 'Failed to load seller profile' }
    });
  }
});

// PUT /api/merchants/me - update seller profile
router.put('/me', authenticateToken, requireMerchant, async (req, res) => {
  try {
    const { businessName, contactEmail, contactPhone, website, description } = req.body;

    if (!validateRequired(businessName) || !validateRequired(contactEmail)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Business name and contact email are required' }
      });
    }

    if (!validateEmail(contactEmail)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_EMAIL', message: 'Please provide a valid contact email address' }
      });
    }

    req.merchant.businessName = String(businessName).trim();
    req.merchant.contactEmail = String(contactEmail).trim().toLowerCase();
    req.merchant.contactPhone = contactPhone ? String(contactPhone).trim() : null;
    req.merchant.website = website ? String(website).trim() : null;
    req.merchant.description = description ? String(description).trim() : null;

    await req.merchant.save();

    res.json({ success: true, data: { merchant: req.merchant.toJSON() } });
  } catch (error) {
    console.error('Merchant update error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'UPDATE_FAILED', message: 'Failed to update seller profile' }
    });
  }
});

// GET /api/merchants/submissions - the seller's own submissions
router.get('/submissions', authenticateToken, requireMerchant, async (req, res) => {
  try {
    const { status } = req.query;
    const submissions = await ProductSubmission.findAll({
      merchantId: req.merchant.id,
      status: status || undefined
    });

    res.json({
      success: true,
      data: {
        submissions: submissions.map(s => s.toJSON()),
        stats: await req.merchant.getStats()
      }
    });
  } catch (error) {
    console.error('Submission list error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SUBMISSIONS_FAILED', message: 'Failed to load your submissions' }
    });
  }
});

// POST /api/merchants/submissions - submit a product for review
router.post('/submissions', authenticateToken, requireMerchant, uploadImages, async (req, res) => {
  try {
    const parsed = parseSubmissionBody(req.body);
    if (parsed.error) {
      await cleanupUploads(req.files);
      return res.status(400).json({ success: false, error: parsed.error });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'IMAGE_REQUIRED', message: 'Please upload at least one product image' }
      });
    }

    const images = req.files.map(file => `/uploads/submissions/${file.filename}`);

    const submission = await ProductSubmission.create({
      merchantId: req.merchant.id,
      ...parsed.values,
      images: JSON.stringify(images),
      status: 'pending'
    });

    const saved = await ProductSubmission.findById(submission.id);

    res.status(201).json({
      success: true,
      data: {
        submission: saved.toJSON(),
        message: 'Product submitted for review. We usually respond within two business days.'
      }
    });
  } catch (error) {
    console.error('Submission creation error:', error);
    await cleanupUploads(req.files);
    res.status(500).json({
      success: false,
      error: { code: 'SUBMISSION_FAILED', message: 'Failed to submit product. Please try again.' }
    });
  }
});

// GET /api/merchants/submissions/:id
router.get('/submissions/:id', authenticateToken, requireMerchant, async (req, res) => {
  try {
    const submission = await ProductSubmission.findById(parseInt(req.params.id));

    if (!submission || submission.merchantId !== req.merchant.id) {
      return res.status(404).json({
        success: false,
        error: { code: 'SUBMISSION_NOT_FOUND', message: 'Submission not found' }
      });
    }

    res.json({ success: true, data: { submission: submission.toJSON() } });
  } catch (error) {
    console.error('Submission fetch error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SUBMISSION_FETCH_FAILED', message: 'Failed to load submission' }
    });
  }
});

// PUT /api/merchants/submissions/:id - revise a pending or rejected submission.
// Any newly uploaded images replace the previous set.
router.put('/submissions/:id', authenticateToken, requireMerchant, uploadImages, async (req, res) => {
  try {
    const submission = await ProductSubmission.findById(parseInt(req.params.id));

    if (!submission || submission.merchantId !== req.merchant.id) {
      await cleanupUploads(req.files);
      return res.status(404).json({
        success: false,
        error: { code: 'SUBMISSION_NOT_FOUND', message: 'Submission not found' }
      });
    }

    if (submission.status === 'approved') {
      await cleanupUploads(req.files);
      return res.status(409).json({
        success: false,
        error: {
          code: 'SUBMISSION_LOCKED',
          message: 'Approved listings are live and can no longer be edited here. Contact support to request a change.'
        }
      });
    }

    const parsed = parseSubmissionBody(req.body);
    if (parsed.error) {
      await cleanupUploads(req.files);
      return res.status(400).json({ success: false, error: parsed.error });
    }

    Object.assign(submission, parsed.values);

    if (req.files && req.files.length > 0) {
      submission.images = JSON.stringify(req.files.map(file => `/uploads/submissions/${file.filename}`));
    }

    // Revising a rejected listing puts it back in the queue
    submission.status = 'pending';
    submission.reviewNotes = null;
    submission.reviewedBy = null;
    submission.reviewedAt = null;

    await submission.save();

    res.json({
      success: true,
      data: {
        submission: (await ProductSubmission.findById(submission.id)).toJSON(),
        message: 'Submission updated and returned to the review queue.'
      }
    });
  } catch (error) {
    console.error('Submission update error:', error);
    await cleanupUploads(req.files);
    res.status(500).json({
      success: false,
      error: { code: 'SUBMISSION_UPDATE_FAILED', message: 'Failed to update submission' }
    });
  }
});

// DELETE /api/merchants/submissions/:id - withdraw a submission that is not live
router.delete('/submissions/:id', authenticateToken, requireMerchant, async (req, res) => {
  try {
    const submission = await ProductSubmission.findById(parseInt(req.params.id));

    if (!submission || submission.merchantId !== req.merchant.id) {
      return res.status(404).json({
        success: false,
        error: { code: 'SUBMISSION_NOT_FOUND', message: 'Submission not found' }
      });
    }

    if (submission.status === 'approved') {
      return res.status(409).json({
        success: false,
        error: {
          code: 'SUBMISSION_LOCKED',
          message: 'Approved listings cannot be withdrawn here. Contact support to delist the product.'
        }
      });
    }

    // Drop the uploaded images along with the record
    for (const imagePath of submission.getImages()) {
      try {
        await fs.unlink(path.join(__dirname, '../..', imagePath));
      } catch (error) {
        console.warn('Failed to remove submission image:', imagePath, error.message);
      }
    }

    await submission.delete();

    res.json({ success: true, message: 'Submission withdrawn' });
  } catch (error) {
    console.error('Submission delete error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SUBMISSION_DELETE_FAILED', message: 'Failed to withdraw submission' }
    });
  }
});

module.exports = router;
