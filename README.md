# Techform

Kaya Market - a South African online marketplace

A general marketplace where anyone in South Africa can buy and sell — homeware, fashion,
food, craft, garden, electronics and everything in between. Prices in Rand including VAT,
nationwide courier delivery, and the payment methods local shoppers actually use.

🎯 Project Overview
Kaya Market is a full marketplace: shoppers browse and check out, sellers list their own
products through a reviewed submission flow, and an admin team approves what goes live.
The look is warm and editorial rather than clinical — earth tones, serif headings and
large photography.

Target Audience
Shoppers across all nine provinces
Independent sellers, small businesses and makers
Anyone with stock to move, from a garage full to a single handmade item

🇿🇦 South African specifics
Currency: all prices in South African Rand, formatted R1 234,56
VAT: 15%, quoted inclusive per local retail practice — VAT is broken out of the total,
never added on top at checkout
Delivery: flat R79 national courier, free over R1 000, R149 express, or R45 to a Pargo
pickup point
Addresses: nine-province dropdown, four-digit postal codes, +27 mobile validation
Payments: card, Instant EFT, SnapScan/Zapper, and cash on delivery (capped at R2 000)

🏪 Marketplace: merchant submissions
Anyone can sign up and sell through a review workflow.

Seller side (`sell.html`)
- Apply in one form — creates both the login and the seller profile (`POST /api/merchants/apply`)
- List an item with name, description, price in Rand, category, stock, SKU, optional JSON
  specs, and up to 6 photos via drag-and-drop upload (5MB each)
- Track every submission's status, revise rejected listings (which returns them to the queue),
  or withdraw anything that is not yet live
- Edit the public business profile shown next to their products

Admin side (`admin.html` → Submissions / Sellers)
- Review queue with pending count badge, status filter and search
- Full submission detail: image gallery, price, stock, SKU, specs and seller contact
- Approve → publishes a live product credited to the seller, and confirms the seller account
- Reject → requires written feedback, which the seller sees in their dashboard
- Seller directory with per-seller submission and live-product counts, plus approve/suspend

Data model
- `merchants` — seller profile linked 1:1 to a user (`pending` | `approved` | `suspended`)
- `product_submissions` — the listing under review (`pending` | `approved` | `rejected`),
  linked to the published product once approved
- `products.merchant_id` — attribution shown on product cards as "by <business name>"

Uploaded submission images live in `uploads/submissions/` until approval; published products
reference the same paths.

✨ Features
Complete Ecommerce Platform: Full product catalog, cart, checkout, and order management
Authentication System: JWT-based with complete UI (login/register modals)
Product Catalog: Advanced search, filtering, and detail views with inventory status
Shopping Cart: Dual storage with real-time synchronization and inventory validation
Enhanced Cart UI: Comprehensive modal with tax calculation, shipping estimates, and inventory checking
Checkout System: Multi-step checkout with order placement and inventory validation
Order Management: Complete order history, tracking, and status updates
Inventory Management: Complete admin dashboard with real-time monitoring, alerts, and bulk operations
Administrative Interface: Comprehensive admin dashboard with complete platform management capabilities
- Admin authentication and role-based access control
- Product management with CRUD operations and image upload
- Advanced inventory management with bulk update capabilities
- User management interface for customer support
- Analytics and reporting system with sales metrics
Analytics and Reporting System: Complete business intelligence platform
- Real-time sales analytics with date range filtering and trend analysis
- Interactive dashboard charts for revenue, orders, and product performance
- Best-selling products analysis and customer insights with segmentation
- Export functionality for sales and inventory reports (JSON/CSV formats)
- Automated daily/weekly/monthly report generation with scheduling system
- Professional analytics dashboard with Chart.js integration and responsive design
Email Notifications: Order confirmations and status updates with cyberpunk templates
Modular Frontend: ES6 class architecture with event-driven communication
Warm Editorial Theme: Earth-toned palette and serif headings, consistent across storefront, seller portal and admin
Responsive Design: Mobile-first approach with touch-friendly interactions
🛠️ Technology Stack
Backend
Express.js: Lightweight, flexible Node.js web framework
SQLite: Embedded database for development and small-to-medium scale deployment
JWT: Stateless authentication for API-first architecture
bcrypt: Industry standard for password hashing
Frontend
Vanilla HTML/CSS/JS: No framework overhead, direct control over styling
ES6 Classes: Modular component system with event-driven architecture
Custom CSS: Editorial design system in styles.css — warm cream canvas, Fraunces serif display
type over Inter, terracotta and ochre accents, scroll-reveal motion (js/SiteMotion.js), and
full-bleed imagery. Shared by the storefront, the seller portal and the admin dashboard.
js/Money.js: Rand formatting and VAT-inclusive order maths, shared by cart, checkout and admin
js/Marketplace.js: category taxonomy, provinces, payment methods and SA address validation

# Installation
Prerequisites
Node.js (v16.0.0 or higher)
npm (comes with Node.js)

Setup
git clone https://github.com/yourusername/techform.git
cd techform

Install dependencies
npm install

Set up environment variables
cp .env.example .env
Edit .env with your configuration

Set up the database
npm run db:setup

Start the development server
npm run dev

Visit http://localhost:3000 in your browser

🚀 Usage
Available Scripts
npm start - Start the production server
npm run dev - Start the development server with hot reloading
npm test - Run the test suite
npm run test:watch - Run tests in watch mode
npm run db:migrate - Run database migrations
npm run db:seed - Seed the database with sample data
npm run db:setup - Run migrations and seed data
npm run db:reset - Reset the database
🏗️ Project Structure
PlainText



├── backend/               # Backend code│   ├── config/           # Configuration files│   ├── database/         # Database schema, migrations, seeds│   ├── middleware/       # Express middleware│   ├── models/           # Data models (incl. Merchant, ProductSubmission)│   ├── routes/           # API route handlers (incl. merchants)│   ├── tests/            # Backend tests│   ├── utils/            # Utility functions│   └── server.js         # Main application entry├── docs/                 # Documentation├── js/                   # Frontend JavaScript modules│   ├── ApiClient.js      # API communication│   ├── CartManager.js    # Shopping cart operations│   ├── CheckoutManager.js # Checkout process│   ├── EnhancedCartModal.js # Cart UI│   ├── MerchantPortal.js # Seller portal and submissions│   ├── NotificationManager.js # User notifications│   ├── ProductManager.js # Product display and search│   ├── SiteMotion.js     # Scroll reveals and header behaviour│   └── UserManager.js    # Authentication and user profile├── tests/                # Frontend tests├── uploads/              # Uploaded files (products/, submissions/)├── admin.html           # Comprehensive admin dashboard interface├── index.html           # Main HTML file├── sell.html            # Merchant seller portal├── script.js            # Main JavaScript file└── styles.css           # Main CSS file
📊 Database Schema
The application uses SQLite with the following main tables:

users - User accounts and authentication
products - Product catalog with inventory
carts - Shopping carts for users and guests
cart_items - Items in shopping carts
orders - Customer orders with status tracking
order_items - Items in customer orders
🔌 API Endpoints
The application provides a RESTful API with the following main endpoints:

/api/auth - Authentication and user management
/api/products - Product catalog and search
/api/cart - Shopping cart operations
/api/orders - Order processing and history
/api/merchants - Seller applications, profiles, and product submissions (multipart image upload)
/api/admin/submissions - Submission review queue, approve and reject
/api/admin/merchants - Seller directory and account status
/api/admin - Complete admin dashboard with inventory, product, user management, and analytics
/api/admin/analytics - Comprehensive business intelligence endpoints
/api/admin/reports - Export and automated reporting system
For detailed API documentation, see API Documentation.

🧪 Testing
The project includes comprehensive test coverage for both backend and frontend:

Bash



Run
# Run all testsnpm test# Run backend tests onlynpm run test:backend# Run frontend tests onlynpm run test:frontend
🤝 Contributing
Contributions are welcome! Please follow these steps:

1.
Fork the repository
2.
Create a feature branch (git checkout -b feature/amazing-feature)
3.
Commit your changes (git commit -m 'Add some amazing feature')
4.
Push to the branch (git push origin feature/amazing-feature)
5.
Open a Pull Request
📝 License
This project is licensed under the MIT License - see the LICENSE file for details.

🔮 Future Development
Upcoming features planned for development:

1.
User Profile Management: Comprehensive user account interface
2.
Payment Integration: Stripe/PayPal integration
3.
Seller Payouts: Revenue splits and payout scheduling for merchants
4.
Shipping Integration: Real-time shipping rates and tracking
5.
Product Reviews: User ratings and review system
6.
Advanced Search: AI-powered product recommendations
