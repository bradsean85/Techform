class AnalyticsManager {
  constructor(apiClient) {
    this.apiClient = apiClient;
    this.charts = {};
  }

  // Load and display dashboard analytics
  async loadDashboard(dateFrom = null, dateTo = null) {
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);

      const response = await this.apiClient.get(`/admin/analytics/dashboard?${params}`);
      
      if (response.success) {
        this.renderDashboard(response.data);
        return response.data;
      } else {
        throw new Error(response.error?.message || 'Failed to load dashboard analytics');
      }
    } catch (error) {
      console.error('Dashboard analytics error:', error);
      throw error;
    }
  }

  // Load sales analytics
  async loadSalesAnalytics(dateFrom = null, dateTo = null, period = 'daily') {
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      params.append('period', period);

      const response = await this.apiClient.get(`/admin/analytics/sales?${params}`);
      
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error?.message || 'Failed to load sales analytics');
      }
    } catch (error) {
      console.error('Sales analytics error:', error);
      throw error;
    }
  }

  // Load revenue analytics
  async loadRevenueAnalytics(dateFrom = null, dateTo = null, period = 'daily') {
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      params.append('period', period);

      const response = await this.apiClient.get(`/admin/analytics/revenue?${params}`);
      
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error?.message || 'Failed to load revenue analytics');
      }
    } catch (error) {
      console.error('Revenue analytics error:', error);
      throw error;
    }
  }

  // Load product performance analytics
  async loadProductAnalytics(dateFrom = null, dateTo = null, limit = 10) {
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      params.append('limit', limit);

      const response = await this.apiClient.get(`/admin/analytics/products?${params}`);
      
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error?.message || 'Failed to load product analytics');
      }
    } catch (error) {
      console.error('Product analytics error:', error);
      throw error;
    }
  }

  // Load customer insights
  async loadCustomerInsights(dateFrom = null, dateTo = null, limit = 10) {
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      params.append('limit', limit);

      const response = await this.apiClient.get(`/admin/analytics/customers?${params}`);
      
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error?.message || 'Failed to load customer insights');
      }
    } catch (error) {
      console.error('Customer insights error:', error);
      throw error;
    }
  }

  // Export sales report
  async exportSalesReport(dateFrom = null, dateTo = null, format = 'json') {
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      params.append('format', format);

      if (format === 'csv') {
        // For CSV, we need to handle the download differently
        const url = `/api/admin/reports/sales/export?${params}`;
        const link = document.createElement('a');
        link.href = url;
        link.download = `sales-report-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return { success: true, message: 'Report downloaded' };
      } else {
        const response = await this.apiClient.get(`/admin/reports/sales/export?${params}`);
        return response;
      }
    } catch (error) {
      console.error('Sales report export error:', error);
      throw error;
    }
  }

  // Export inventory report
  async exportInventoryReport(format = 'json') {
    try {
      const params = new URLSearchParams();
      params.append('format', format);

      if (format === 'csv') {
        // For CSV, we need to handle the download differently
        const url = `/api/admin/reports/inventory/export?${params}`;
        const link = document.createElement('a');
        link.href = url;
        link.download = `inventory-report-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return { success: true, message: 'Report downloaded' };
      } else {
        const response = await this.apiClient.get(`/admin/reports/inventory/export?${params}`);
        return response;
      }
    } catch (error) {
      console.error('Inventory report export error:', error);
      throw error;
    }
  }

  // Schedule automated reports
  async scheduleReport(reportType, frequency, recipients = []) {
    try {
      const response = await this.apiClient.post('/admin/reports/schedule', {
        reportType,
        frequency,
        recipients
      });
      
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error?.message || 'Failed to schedule report');
      }
    } catch (error) {
      console.error('Report scheduling error:', error);
      throw error;
    }
  }

  // Render dashboard with analytics data
  renderDashboard(data) {
    const dashboardContainer = document.getElementById('analytics-dashboard');
    if (!dashboardContainer) return;

    dashboardContainer.innerHTML = `
      <div class="analytics-dashboard">
        <div class="dashboard-header">
          <h2 class="neon-text">Analytics Dashboard</h2>
          <div class="date-filters">
            <input type="date" id="dateFrom" class="cyber-input">
            <input type="date" id="dateTo" class="cyber-input">
            <button id="applyFilters" class="cyber-button">Apply Filters</button>
            <button id="exportReports" class="cyber-button secondary">Export Reports</button>
          </div>
        </div>

        <div class="dashboard-grid">
          <!-- Sales Summary Cards -->
          <div class="analytics-card">
            <h3>Sales Overview</h3>
            <div class="metrics-grid">
              <div class="metric">
                <span class="metric-value">${data.sales.summary.order_count || 0}</span>
                <span class="metric-label">Total Orders</span>
              </div>
              <div class="metric">
                <span class="metric-value">${Money.format((data.sales.summary.total_revenue || 0))}</span>
                <span class="metric-label">Total Revenue</span>
              </div>
              <div class="metric">
                <span class="metric-value">${Money.format((data.sales.summary.average_order_value || 0))}</span>
                <span class="metric-label">Avg Order Value</span>
              </div>
              <div class="metric">
                <span class="metric-value">${data.sales.summary.unique_customers || 0}</span>
                <span class="metric-label">Unique Customers</span>
              </div>
            </div>
          </div>

          <!-- Inventory Summary -->
          <div class="analytics-card">
            <h3>Inventory Status</h3>
            <div class="metrics-grid">
              <div class="metric">
                <span class="metric-value">${data.inventory.totalProducts || 0}</span>
                <span class="metric-label">Total Products</span>
              </div>
              <div class="metric">
                <span class="metric-value">${data.inventory.inStockCount || 0}</span>
                <span class="metric-label">In Stock</span>
              </div>
              <div class="metric warning">
                <span class="metric-value">${data.inventory.lowStockCount || 0}</span>
                <span class="metric-label">Low Stock</span>
              </div>
              <div class="metric critical">
                <span class="metric-value">${data.inventory.outOfStockCount || 0}</span>
                <span class="metric-label">Out of Stock</span>
              </div>
            </div>
          </div>

          <!-- Sales Trend Chart -->
          <div class="analytics-card chart-card">
            <h3>Sales Trend</h3>
            <canvas id="salesTrendChart"></canvas>
          </div>

          <!-- Revenue by Category -->
          <div class="analytics-card chart-card">
            <h3>Revenue by Category</h3>
            <canvas id="revenueCategoryChart"></canvas>
          </div>

          <!-- Top Products -->
          <div class="analytics-card">
            <h3>Best Selling Products</h3>
            <div class="product-list">
              ${data.products.bestSellingProducts.slice(0, 5).map(product => `
                <div class="product-item">
                  <span class="product-name">${product.name}</span>
                  <span class="product-metric">${product.total_sold} sold</span>
                  <span class="product-revenue">${Money.format((product.total_revenue || 0))}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Top Customers -->
          <div class="analytics-card">
            <h3>Top Customers</h3>
            <div class="customer-list">
              ${data.customers.topCustomers.slice(0, 5).map(customer => `
                <div class="customer-item">
                  <span class="customer-name">${customer.first_name} ${customer.last_name}</span>
                  <span class="customer-orders">${customer.order_count} orders</span>
                  <span class="customer-spent">${Money.format((customer.total_spent || 0))}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    // Initialize charts
    this.initializeCharts(data);
    this.bindEventListeners();
  }

  // Initialize charts using Chart.js (if available)
  initializeCharts(data) {
    // Sales Trend Chart
    const salesTrendCtx = document.getElementById('salesTrendChart');
    if (salesTrendCtx && typeof Chart !== 'undefined') {
      this.charts.salesTrend = new Chart(salesTrendCtx, {
        type: 'line',
        data: {
          labels: data.sales.salesTrend.map(item => item.period),
          datasets: [{
            label: 'Revenue',
            data: data.sales.salesTrend.map(item => item.revenue),
            borderColor: '#00ff88',
            backgroundColor: 'rgba(0, 255, 136, 0.1)',
            tension: 0.4
          }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              labels: { color: '#00ff88' }
            }
          },
          scales: {
            x: { ticks: { color: '#00ff88' } },
            y: { ticks: { color: '#00ff88' } }
          }
        }
      });
    }

    // Revenue by Category Chart
    const revenueCategoryCtx = document.getElementById('revenueCategoryChart');
    if (revenueCategoryCtx && typeof Chart !== 'undefined') {
      this.charts.revenueCategory = new Chart(revenueCategoryCtx, {
        type: 'doughnut',
        data: {
          labels: data.revenue.revenueByCategory.map(item => item.category),
          datasets: [{
            data: data.revenue.revenueByCategory.map(item => item.revenue),
            backgroundColor: [
              '#00ff88',
              '#ff0080',
              '#0080ff',
              '#ffff00',
              '#ff8000'
            ]
          }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              labels: { color: '#00ff88' }
            }
          }
        }
      });
    }
  }

  // Bind event listeners for dashboard interactions
  bindEventListeners() {
    const applyFiltersBtn = document.getElementById('applyFilters');
    const exportReportsBtn = document.getElementById('exportReports');

    if (applyFiltersBtn) {
      applyFiltersBtn.addEventListener('click', () => {
        const dateFrom = document.getElementById('dateFrom').value;
        const dateTo = document.getElementById('dateTo').value;
        this.loadDashboard(dateFrom, dateTo);
      });
    }

    if (exportReportsBtn) {
      exportReportsBtn.addEventListener('click', () => {
        this.showExportModal();
      });
    }
  }

  // Show export modal
  showExportModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-content cyber-modal">
        <div class="modal-header">
          <h3>Export Reports</h3>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <div class="export-options">
            <div class="option-group">
              <label>Report Type:</label>
              <select id="reportType" class="cyber-select">
                <option value="sales">Sales Report</option>
                <option value="inventory">Inventory Report</option>
              </select>
            </div>
            <div class="option-group">
              <label>Format:</label>
              <select id="exportFormat" class="cyber-select">
                <option value="json">JSON</option>
                <option value="csv">CSV</option>
              </select>
            </div>
            <div class="option-group" id="dateRangeGroup">
              <label>Date Range:</label>
              <input type="date" id="exportDateFrom" class="cyber-input">
              <input type="date" id="exportDateTo" class="cyber-input">
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button id="exportBtn" class="cyber-button">Export</button>
          <button id="cancelExport" class="cyber-button secondary">Cancel</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Bind modal events
    modal.querySelector('.modal-close').addEventListener('click', () => {
      document.body.removeChild(modal);
    });

    modal.querySelector('#cancelExport').addEventListener('click', () => {
      document.body.removeChild(modal);
    });

    modal.querySelector('#exportBtn').addEventListener('click', async () => {
      const reportType = modal.querySelector('#reportType').value;
      const format = modal.querySelector('#exportFormat').value;
      const dateFrom = modal.querySelector('#exportDateFrom').value;
      const dateTo = modal.querySelector('#exportDateTo').value;

      try {
        if (reportType === 'sales') {
          await this.exportSalesReport(dateFrom, dateTo, format);
        } else {
          await this.exportInventoryReport(format);
        }
        document.body.removeChild(modal);
      } catch (error) {
        alert('Export failed: ' + error.message);
      }
    });

    // Hide date range for inventory reports
    modal.querySelector('#reportType').addEventListener('change', (e) => {
      const dateRangeGroup = modal.querySelector('#dateRangeGroup');
      if (e.target.value === 'inventory') {
        dateRangeGroup.style.display = 'none';
      } else {
        dateRangeGroup.style.display = 'block';
      }
    });
  }

  // Format currency
  formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount || 0);
  }

  // Format date
  formatDate(dateString) {
    return new Date(dateString).toLocaleDateString();
  }

  // Destroy charts when component is unmounted
  destroy() {
    Object.values(this.charts).forEach(chart => {
      if (chart && typeof chart.destroy === 'function') {
        chart.destroy();
      }
    });
    this.charts = {};
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AnalyticsManager;
}