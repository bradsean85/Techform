const axios = require('axios');

const BASE_URL = 'http://localhost:3000/api';

async function testAnalyticsAPI() {
  try {
    console.log('Testing Analytics API...\n');

    // First, try to create an admin user and login
    console.log('1. Creating admin user...');
    try {
      await axios.post(`${BASE_URL}/auth/register`, {
        email: 'admin@test.com',
        password: 'password123',
        firstName: 'Admin',
        lastName: 'User'
      });
      console.log('✓ Admin user created');
    } catch (error) {
      if (error.response?.status === 400 && error.response?.data?.error?.code === 'EMAIL_EXISTS') {
        console.log('✓ Admin user already exists');
      } else {
        console.log('✗ Failed to create admin user:', error.response?.data || error.message);
      }
    }

    // Login to get token
    console.log('\n2. Logging in...');
    const loginResponse = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'admin@test.com',
      password: 'password123'
    });

    const token = loginResponse.data.data.token;
    console.log('✓ Login successful, token obtained');

    // Set up headers for authenticated requests
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    // Test dashboard analytics
    console.log('\n3. Testing dashboard analytics...');
    try {
      const dashboardResponse = await axios.get(`${BASE_URL}/admin/analytics/dashboard`, { headers });
      console.log('✓ Dashboard analytics:', {
        hasData: !!dashboardResponse.data.data,
        generatedAt: dashboardResponse.data.data?.generatedAt
      });
    } catch (error) {
      console.log('✗ Dashboard analytics failed:', error.response?.data || error.message);
    }

    // Test sales analytics
    console.log('\n4. Testing sales analytics...');
    try {
      const salesResponse = await axios.get(`${BASE_URL}/admin/analytics/sales`, { headers });
      console.log('✓ Sales analytics:', {
        orderCount: salesResponse.data.data?.summary?.order_count || 0,
        totalRevenue: salesResponse.data.data?.summary?.total_revenue || 0
      });
    } catch (error) {
      console.log('✗ Sales analytics failed:', error.response?.data || error.message);
    }

    // Test revenue analytics
    console.log('\n5. Testing revenue analytics...');
    try {
      const revenueResponse = await axios.get(`${BASE_URL}/admin/analytics/revenue`, { headers });
      console.log('✓ Revenue analytics:', {
        hasRevenueTrend: !!revenueResponse.data.data?.revenueTrend,
        hasCategoryData: !!revenueResponse.data.data?.revenueByCategory
      });
    } catch (error) {
      console.log('✗ Revenue analytics failed:', error.response?.data || error.message);
    }

    // Test product analytics
    console.log('\n6. Testing product analytics...');
    try {
      const productResponse = await axios.get(`${BASE_URL}/admin/analytics/products`, { headers });
      console.log('✓ Product analytics:', {
        bestSellingCount: productResponse.data.data?.bestSellingProducts?.length || 0,
        topRevenueCount: productResponse.data.data?.topRevenueProducts?.length || 0
      });
    } catch (error) {
      console.log('✗ Product analytics failed:', error.response?.data || error.message);
    }

    // Test customer insights
    console.log('\n7. Testing customer insights...');
    try {
      const customerResponse = await axios.get(`${BASE_URL}/admin/analytics/customers`, { headers });
      console.log('✓ Customer insights:', {
        topCustomersCount: customerResponse.data.data?.topCustomers?.length || 0,
        hasSegments: !!customerResponse.data.data?.customerSegments
      });
    } catch (error) {
      console.log('✗ Customer insights failed:', error.response?.data || error.message);
    }

    // Test sales report export
    console.log('\n8. Testing sales report export...');
    try {
      const exportResponse = await axios.get(`${BASE_URL}/admin/reports/sales/export`, { headers });
      console.log('✓ Sales report export:', {
        hasReport: !!exportResponse.data.data?.report,
        hasSummary: !!exportResponse.data.data?.summary
      });
    } catch (error) {
      console.log('✗ Sales report export failed:', error.response?.data || error.message);
    }

    // Test inventory report export
    console.log('\n9. Testing inventory report export...');
    try {
      const inventoryResponse = await axios.get(`${BASE_URL}/admin/reports/inventory/export`, { headers });
      console.log('✓ Inventory report export:', {
        hasReport: !!inventoryResponse.data.data?.report,
        hasSummary: !!inventoryResponse.data.data?.summary
      });
    } catch (error) {
      console.log('✗ Inventory report export failed:', error.response?.data || error.message);
    }

    // Test report scheduling
    console.log('\n10. Testing report scheduling...');
    try {
      const scheduleResponse = await axios.post(`${BASE_URL}/admin/reports/schedule`, {
        reportType: 'sales',
        frequency: 'weekly',
        recipients: ['admin@test.com']
      }, { headers });
      console.log('✓ Report scheduling:', {
        scheduleId: scheduleResponse.data.data?.scheduleId,
        nextRun: scheduleResponse.data.data?.nextRun
      });
    } catch (error) {
      console.log('✗ Report scheduling failed:', error.response?.data || error.message);
    }

    console.log('\n✅ Analytics API testing completed!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testAnalyticsAPI();