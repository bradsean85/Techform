const axios = require('axios');

const BASE_URL = 'http://localhost:3000/api';

async function testAdminUser() {
  try {
    console.log('Testing admin user setup...\n');

    // Login to get token
    console.log('1. Logging in...');
    const loginResponse = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'admin@test.com',
      password: 'password123'
    });

    const token = loginResponse.data.data.token;
    console.log('✓ Login successful');

    // Get user profile to check admin status
    console.log('\n2. Checking user profile...');
    const profileResponse = await axios.get(`${BASE_URL}/auth/profile`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    console.log('User profile:', {
      email: profileResponse.data.data.email,
      isAdmin: profileResponse.data.data.isAdmin,
      firstName: profileResponse.data.data.firstName,
      lastName: profileResponse.data.data.lastName
    });

    // If not admin, try to make admin (this would need to be done manually in a real system)
    if (!profileResponse.data.data.isAdmin) {
      console.log('\n⚠️  User is not admin. In a real system, you would need to manually set admin privileges in the database.');
    }

    // Test a simple admin endpoint
    console.log('\n3. Testing admin dashboard access...');
    try {
      const dashboardResponse = await axios.get(`${BASE_URL}/admin/inventory/dashboard`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      console.log('✓ Admin dashboard accessible');
    } catch (error) {
      console.log('✗ Admin dashboard failed:', error.response?.status, error.response?.data?.error?.message);
    }

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

testAdminUser();