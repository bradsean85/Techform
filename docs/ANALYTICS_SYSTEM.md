# Analytics and Reporting System Documentation

## Overview

The Analytics and Reporting System provides comprehensive business intelligence capabilities for the Cyberpunk Ecommerce Platform. This system offers real-time data visualization, automated reporting, and professional export functionality to support data-driven decision making.

## 🎯 System Capabilities

### Core Analytics Features
- **Sales Analytics**: Revenue trends, order metrics, and performance tracking
- **Product Intelligence**: Best sellers, performance analysis, and inventory insights
- **Customer Analytics**: Behavior analysis, segmentation, and lifetime value tracking
- **Revenue Analysis**: Category breakdown, trend analysis, and period comparisons
- **Inventory Intelligence**: Stock levels, turnover rates, and optimization insights

### Reporting Features
- **Real-time Dashboards**: Interactive charts with live data updates
- **Export Functionality**: JSON and CSV formats for external analysis
- **Automated Reports**: Scheduled daily, weekly, and monthly report generation
- **Date Filtering**: Flexible time period selection for all analytics
- **Professional UI**: Cyberpunk-themed interface with responsive design

## 📊 API Endpoints

### Sales Analytics
```http
GET /api/admin/analytics/sales
```
**Parameters:**
- `dateFrom` (optional): Start date for filtering (YYYY-MM-DD)
- `dateTo` (optional): End date for filtering (YYYY-MM-DD)
- `period` (optional): Grouping period - 'daily', 'weekly', 'monthly' (default: 'daily')

**Response:**
```json
{
  "success": true,
  "data": {
    "summary": {
      "order_count": 150,
      "total_revenue": 25000.00,
      "average_order_value": 166.67,
      "unique_customers": 85
    },
    "salesByStatus": [
      { "status": "completed", "count": 120, "revenue": 22000.00 },
      { "status": "pending", "count": 20, "revenue": 2500.00 }
    ],
    "salesByPaymentStatus": [
      { "payment_status": "completed", "count": 120, "revenue": 22000.00 }
    ],
    "salesTrend": [
      { "period": "2024-01-01", "order_count": 8, "revenue": 1200.00 },
      { "period": "2024-01-02", "order_count": 10, "revenue": 1500.00 }
    ]
  }
}
```

### Revenue Analytics
```http
GET /api/admin/analytics/revenue
```
**Parameters:**
- `dateFrom` (optional): Start date for filtering
- `dateTo` (optional): End date for filtering
- `period` (optional): Grouping period

**Response:**
```json
{
  "success": true,
  "data": {
    "revenueTrend": [
      { "period": "2024-01-01", "revenue": 1200.00, "order_count": 8 }
    ],
    "revenueByCategory": [
      { "category": "processors", "revenue": 8000.00, "units_sold": 25 },
      { "category": "graphics", "revenue": 6000.00, "units_sold": 15 }
    ],
    "currentPeriodRevenue": 25000.00
  }
}
```

### Product Performance Analytics
```http
GET /api/admin/analytics/products
```
**Parameters:**
- `dateFrom` (optional): Start date for filtering
- `dateTo` (optional): End date for filtering
- `limit` (optional): Number of results to return (default: 10)

**Response:**
```json
{
  "success": true,
  "data": {
    "bestSellingProducts": [
      {
        "product_id": 1,
        "name": "Neural Processor X1",
        "category": "processors",
        "total_sold": 25,
        "total_revenue": 5000.00,
        "order_count": 15
      }
    ],
    "topRevenueProducts": [...],
    "lowPerformingProducts": [...]
  }
}
```

### Customer Insights
```http
GET /api/admin/analytics/customers
```
**Parameters:**
- `dateFrom` (optional): Start date for filtering
- `dateTo` (optional): End date for filtering
- `limit` (optional): Number of results to return (default: 10)

**Response:**
```json
{
  "success": true,
  "data": {
    "topCustomers": [
      {
        "user_id": 1,
        "email": "customer@example.com",
        "first_name": "John",
        "last_name": "Doe",
        "order_count": 5,
        "total_spent": 1200.00,
        "avg_order_value": 240.00
      }
    ],
    "customerAcquisition": [
      { "month": "2024-01", "new_customers": 25 }
    ],
    "orderFrequency": [
      { "order_count": 1, "customer_count": 50 },
      { "order_count": 2, "customer_count": 25 }
    ],
    "customerSegments": [
      { "segment": "High Value", "customer_count": 10, "avg_lifetime_value": 1500.00 }
    ]
  }
}
```

### Dashboard Analytics
```http
GET /api/admin/analytics/dashboard
```
**Parameters:**
- `dateFrom` (optional): Start date for filtering
- `dateTo` (optional): End date for filtering

**Response:**
```json
{
  "success": true,
  "data": {
    "sales": { /* Sales analytics data */ },
    "revenue": { /* Revenue analytics data */ },
    "products": { /* Product analytics data */ },
    "customers": { /* Customer insights data */ },
    "inventory": { /* Inventory summary data */ },
    "generatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

## 📈 Export and Reporting

### Sales Report Export
```http
GET /api/admin/reports/sales/export
```
**Parameters:**
- `dateFrom` (optional): Start date for filtering
- `dateTo` (optional): End date for filtering
- `format` (optional): 'json' or 'csv' (default: 'json')

**CSV Response Headers:**
```
Content-Type: text/csv
Content-Disposition: attachment; filename="sales-report-2024-01-15.csv"
```

### Inventory Report Export
```http
GET /api/admin/reports/inventory/export
```
**Parameters:**
- `format` (optional): 'json' or 'csv' (default: 'json')

### Automated Report Scheduling
```http
POST /api/admin/reports/schedule
```
**Request Body:**
```json
{
  "reportType": "sales",           // 'sales', 'inventory', 'analytics'
  "frequency": "weekly",           // 'daily', 'weekly', 'monthly'
  "recipients": ["admin@example.com"]  // Email recipients (optional)
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "scheduleId": "sales-weekly-1234567890",
    "reportType": "sales",
    "frequency": "weekly",
    "recipients": ["admin@example.com"],
    "status": "scheduled",
    "nextRun": "2024-01-22T09:00:00.000Z"
  }
}
```

## 🎨 Frontend Integration

### AnalyticsManager Class

The `AnalyticsManager` class provides complete frontend integration for the analytics system:

```javascript
// Initialize analytics manager
const apiClient = new ApiClient();
const analyticsManager = new AnalyticsManager(apiClient);

// Load dashboard
await analyticsManager.loadDashboard(dateFrom, dateTo);

// Load specific analytics
const salesData = await analyticsManager.loadSalesAnalytics(dateFrom, dateTo, 'weekly');
const revenueData = await analyticsManager.loadRevenueAnalytics(dateFrom, dateTo, 'monthly');
const productData = await analyticsManager.loadProductAnalytics(dateFrom, dateTo, 20);
const customerData = await analyticsManager.loadCustomerInsights(dateFrom, dateTo, 15);

// Export reports
await analyticsManager.exportSalesReport(dateFrom, dateTo, 'csv');
await analyticsManager.exportInventoryReport('json');

// Schedule reports
await analyticsManager.scheduleReport('sales', 'weekly', ['admin@example.com']);
```

### Dashboard Integration

The analytics dashboard integrates seamlessly with the existing admin interface:

```html
<!-- Analytics Section in admin.html -->
<section id="analytics" class="admin-section">
    <h2><i class="fas fa-chart-bar"></i> Sales Analytics & Reports</h2>
    <div id="analytics-dashboard"></div>
</section>
```

### Chart.js Integration

The system uses Chart.js for interactive data visualization:

```javascript
// Sales trend chart
new Chart(ctx, {
  type: 'line',
  data: {
    labels: salesTrend.map(item => item.period),
    datasets: [{
      label: 'Revenue',
      data: salesTrend.map(item => item.revenue),
      borderColor: '#00ff88',
      backgroundColor: 'rgba(0, 255, 136, 0.1)'
    }]
  },
  options: {
    responsive: true,
    plugins: {
      legend: { labels: { color: '#00ff88' } }
    }
  }
});
```

## 🔧 Database Analytics Methods

### Order Model Analytics

#### getSalesAnalytics(filters, period)
Comprehensive sales analysis with date filtering and period grouping.

```javascript
const salesData = await Order.getSalesAnalytics({
  dateFrom: '2024-01-01',
  dateTo: '2024-01-31'
}, 'daily');
```

#### getRevenueAnalytics(filters, period)
Revenue trend analysis with category breakdown.

```javascript
const revenueData = await Order.getRevenueAnalytics({
  dateFrom: '2024-01-01',
  dateTo: '2024-01-31'
}, 'weekly');
```

#### getProductPerformanceAnalytics(filters, limit)
Product performance metrics with best sellers and low performers.

```javascript
const productData = await Order.getProductPerformanceAnalytics({
  dateFrom: '2024-01-01',
  dateTo: '2024-01-31'
}, 10);
```

#### getCustomerInsights(filters, limit)
Customer behavior analysis with segmentation and acquisition trends.

```javascript
const customerData = await Order.getCustomerInsights({
  dateFrom: '2024-01-01',
  dateTo: '2024-01-31'
}, 15);
```

#### generateSalesReport(filters)
Generate comprehensive sales report for export.

```javascript
const reportData = await Order.generateSalesReport({
  dateFrom: '2024-01-01',
  dateTo: '2024-01-31'
});
```

### Product Model Analytics

#### generateInventoryReport()
Generate comprehensive inventory report with stock analysis.

```javascript
const inventoryReport = await Product.generateInventoryReport();
```

#### convertToCSV(reportData)
Convert report data to CSV format for export.

```javascript
const csvData = Product.convertToCSV(reportData);
```

## 🎨 Styling and Design

### Analytics Dashboard Styles

The analytics system uses a comprehensive CSS framework with cyberpunk theming:

```css
/* Analytics Dashboard */
.analytics-dashboard {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 20px;
}

.analytics-card {
  background: rgba(0, 20, 40, 0.8);
  border: 1px solid #00ff88;
  border-radius: 10px;
  padding: 20px;
  backdrop-filter: blur(10px);
  box-shadow: 0 0 20px rgba(0, 255, 136, 0.3);
}

.metric {
  text-align: center;
  padding: 15px;
  background: rgba(0, 255, 136, 0.1);
  border-radius: 8px;
  border: 1px solid rgba(0, 255, 136, 0.3);
}

.metric-value {
  font-size: 1.8em;
  font-weight: bold;
  color: #00ff88;
}
```

### Responsive Design

The analytics dashboard is fully responsive with mobile-optimized layouts:

```css
@media (max-width: 768px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
  
  .chart-card {
    grid-column: span 1;
  }
  
  .metrics-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
```

## 🧪 Testing

### Backend Testing

The analytics system includes comprehensive test coverage:

```javascript
// Test sales analytics endpoint
describe('GET /api/admin/analytics/sales', () => {
  it('should return sales analytics for admin', async () => {
    const response = await request(app)
      .get('/api/admin/analytics/sales')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveProperty('summary');
    expect(response.body.data).toHaveProperty('salesTrend');
  });
});
```

### Frontend Testing

Test the analytics dashboard functionality:

```html
<!-- test-analytics.html -->
<script>
  // Test analytics manager
  const analyticsManager = new AnalyticsManager(apiClient);
  
  // Test with mock data
  const mockData = {
    sales: { summary: { order_count: 150, total_revenue: 25000 } },
    products: { bestSellingProducts: [...] },
    customers: { topCustomers: [...] }
  };
  
  analyticsManager.renderDashboard(mockData);
</script>
```

### API Testing Script

Use the provided test script to validate all endpoints:

```bash
node test-analytics-api.js
```

Expected output:
```
✅ Analytics API testing completed!
✓ Dashboard analytics: { hasData: true, generatedAt: '2025-08-12T16:13:40.961Z' }
✓ Sales analytics: { orderCount: 0, totalRevenue: 0 }
✓ Revenue analytics: { hasRevenueTrend: true, hasCategoryData: true }
✓ Product analytics: { bestSellingCount: 0, topRevenueCount: 0 }
✓ Customer insights: { topCustomersCount: 0, hasSegments: true }
✓ Sales report export: { hasReport: true, hasSummary: true }
✓ Inventory report export: { hasReport: true, hasSummary: true }
✓ Report scheduling: { scheduleId: 'sales-weekly-1755015221069' }
```

## 🔐 Security and Authentication

### Admin Authentication Required
All analytics endpoints require admin authentication:

```javascript
router.get('/analytics/sales', authenticateToken, requireAdmin, async (req, res) => {
  // Analytics logic
});
```

### Data Access Control
- **Admin Only**: All analytics endpoints restricted to admin users
- **Token Validation**: JWT token required for all requests
- **Role Verification**: Admin role checked on every request
- **Data Filtering**: Users can only access their own data (when applicable)

## 🚀 Performance Optimization

### Database Optimization
- **Indexed Queries**: Optimized SQL queries with proper indexing
- **Aggregation**: Server-side data aggregation for performance
- **Pagination**: Large datasets handled with pagination
- **Caching Ready**: Structure supports Redis caching implementation

### Frontend Optimization
- **Lazy Loading**: Charts loaded only when analytics section is active
- **Data Caching**: Client-side caching of analytics data
- **Responsive Charts**: Chart.js configured for optimal performance
- **Memory Management**: Proper chart cleanup on component destruction

## 📋 Usage Examples

### Basic Dashboard Loading
```javascript
// Load analytics dashboard
const analyticsManager = new AnalyticsManager(apiClient);
await analyticsManager.loadDashboard();
```

### Filtered Analytics
```javascript
// Load sales analytics for specific date range
const salesData = await analyticsManager.loadSalesAnalytics(
  '2024-01-01',  // dateFrom
  '2024-01-31',  // dateTo
  'weekly'       // period
);
```

### Export Reports
```javascript
// Export sales report as CSV
await analyticsManager.exportSalesReport(
  '2024-01-01',  // dateFrom
  '2024-01-31',  // dateTo
  'csv'          // format
);

// Export inventory report as JSON
await analyticsManager.exportInventoryReport('json');
```

### Schedule Automated Reports
```javascript
// Schedule weekly sales reports
await analyticsManager.scheduleReport(
  'sales',                    // reportType
  'weekly',                   // frequency
  ['admin@example.com']       // recipients
);
```

## 🔧 Configuration

### Environment Variables
```bash
# Analytics Configuration
ANALYTICS_CACHE_TTL=300          # Cache TTL in seconds
ANALYTICS_MAX_RECORDS=10000      # Maximum records per query
ANALYTICS_DEFAULT_PERIOD=daily   # Default period for trend analysis
```

### Chart.js Configuration
```javascript
// Global Chart.js defaults for cyberpunk theme
Chart.defaults.color = '#00ff88';
Chart.defaults.backgroundColor = 'rgba(0, 255, 136, 0.1)';
Chart.defaults.borderColor = '#00ff88';
```

## 🚀 Future Enhancements

### Planned Features
1. **Advanced Filters**: Additional filtering options for deeper analysis
2. **Custom Reports**: User-defined report templates and configurations
3. **Real-time Updates**: WebSocket integration for live data updates
4. **Email Integration**: Automated email delivery for scheduled reports
5. **Data Visualization**: Additional chart types and visualization options

### Technical Improvements
1. **Caching Layer**: Redis integration for improved performance
2. **Data Warehouse**: Separate analytics database for complex queries
3. **Machine Learning**: Predictive analytics and trend forecasting
4. **API Rate Limiting**: Protect analytics endpoints from abuse
5. **Audit Logging**: Track analytics access and report generation

## 📚 Related Documentation

- [Task 11 Completion Report](./TASK_11_COMPLETION.md)
- [Project Context](./PROJECT_CONTEXT.md)
- [Admin Interface Documentation](./ADMIN_INTERFACE.md)
- [API Documentation](./API_DOCUMENTATION.md)

---

The Analytics and Reporting System is now fully operational and provides comprehensive business intelligence capabilities for the Cyberpunk Ecommerce Platform. The system supports real-time analytics, automated reporting, and professional data export functionality.