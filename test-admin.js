const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

async function testAdminFunctionality() {
  const baseUrl = 'http://localhost:3000/api';
  let token = null;
  
  try {
    console.log('Testing admin functionality...\n');
    
    // Test login with admin credentials
    console.log('1. Testing admin login...');
    const loginResponse = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@cyberpunk-store.com',
        password: 'admin123'
      })
    });
    
    const loginData = await loginResponse.json();
    if (!loginData.success) {
      throw new Error('Login failed: ' + loginData.error?.message);
    }
    
    token = loginData.data.token;
    console.log('✓ Admin login successful');
    
    // Test inventory dashboard
    console.log('\n2. Testing inventory dashboard...');
    const dashboardResponse = await fetch(`${baseUrl}/admin/inventory/dashboard`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const dashboardData = await dashboardResponse.json();
    if (!dashboardData.success) {
      throw new Error('Dashboard failed: ' + dashboardData.error?.message);
    }
    
    console.log('✓ Dashboard data:', dashboardData.data.summary);
    
    // Test products list
    console.log('\n3. Testing admin products list...');
    const productsResponse = await fetch(`${baseUrl}/admin/inventory/products`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const productsData = await productsResponse.json();
    if (!productsData.success) {
      throw new Error('Products list failed: ' + productsData.error?.message);
    }
    
    console.log(`✓ Found ${productsData.data.products.length} products`);
    
    // Test users list
    console.log('\n4. Testing users list...');
    const usersResponse = await fetch(`${baseUrl}/admin/users`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const usersData = await usersResponse.json();
    if (!usersData.success) {
      throw new Error('Users list failed: ' + usersData.error?.message);
    }
    
    console.log(`✓ Found ${usersData.data.users.length} users`);
    
    // Test analytics
    console.log('\n5. Testing analytics...');
    const analyticsResponse = await fetch(`${baseUrl}/admin/analytics`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const analyticsData = await analyticsResponse.json();
    if (!analyticsData.success) {
      throw new Error('Analytics failed: ' + analyticsData.error?.message);
    }
    
    console.log('✓ Analytics data retrieved');
    
    console.log('\n✅ All admin functionality tests passed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testAdminFunctionality();