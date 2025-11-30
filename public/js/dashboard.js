// API Configuration
const API_URL = '/api';

// Auth helpers
function getToken() {
    return localStorage.getItem('token');
}

function getUser() {
    return JSON.parse(localStorage.getItem('user') || '{}');
}

function getTenant() {
    return JSON.parse(localStorage.getItem('tenant') || '{}');
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('tenant');
    window.location.href = '/';
}

// API request helper
async function apiRequest(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${getToken()}`
        }
    };
    if (body) options.body = JSON.stringify(body);

    const response = await fetch(`${API_URL}${endpoint}`, options);
    const data = await response.json();

    if (response.status === 401) {
        logout();
        throw new Error('Session expired');
    }

    return data;
}

// Format currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(amount);
}

// Format date
function formatDate(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// Chart instances
let revenueChart, statusChart, customersChart, productsChart;

// Initialize dashboard
async function initDashboard() {
    // Check auth
    if (!getToken()) {
        window.location.href = '/';
        return;
    }

    // Set user info
    const user = getUser();
    const tenant = getTenant();
    
    document.getElementById('userName').textContent = user.name || 'Admin';
    document.getElementById('userAvatar').textContent = (user.name || 'A')[0].toUpperCase();
    document.getElementById('tenantName').textContent = tenant.name || 'My Store';

    // Check connection status
    checkConnectionStatus();

    // Load dashboard data
    await loadDashboardStats();
    await loadGrowthMetrics();
    await loadRevenueTrend();
    await loadOrderStatus();
    await loadTopCustomers();
    await loadTopProducts();
    await loadRecentOrders();

    // Setup navigation
    setupNavigation();
}

// Check Shopify connection status
async function checkConnectionStatus() {
    try {
        const response = await apiRequest('/shopify/status');
        const statusEl = document.getElementById('connectionStatus');
        
        if (response.data.isConnected) {
            statusEl.className = 'connection-status connected';
            statusEl.innerHTML = '<i class="bi bi-circle-fill"></i><span>Connected</span>';
        } else {
            statusEl.className = 'connection-status disconnected';
            statusEl.innerHTML = '<i class="bi bi-circle-fill"></i><span>Not Connected</span>';
        }
    } catch (error) {
        console.error('Error checking connection:', error);
    }
}

// Load dashboard stats
async function loadDashboardStats() {
    try {
        const response = await apiRequest('/analytics/dashboard');
        if (response.success) {
            const data = response.data;
            document.getElementById('totalCustomers').textContent = data.totalCustomers.toLocaleString();
            document.getElementById('totalOrders').textContent = data.totalOrders.toLocaleString();
            document.getElementById('totalRevenue').textContent = formatCurrency(data.totalRevenue);
            document.getElementById('totalProducts').textContent = data.totalProducts.toLocaleString();
            document.getElementById('avgOrderValue').textContent = formatCurrency(data.averageOrderValue);
        }
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// Load growth metrics
async function loadGrowthMetrics() {
    try {
        const response = await apiRequest('/analytics/growth');
        if (response.success) {
            const data = response.data;
            
            updateTrend('customerTrend', data.customers.growth);
            updateTrend('orderTrend', data.orders.growth);
            updateTrend('revenueTrend', data.revenue.growth);
        }
    } catch (error) {
        console.error('Error loading growth:', error);
    }
}

function updateTrend(elementId, growth) {
    const el = document.getElementById(elementId);
    const isPositive = parseFloat(growth) >= 0;
    el.className = `trend ${isPositive ? 'up' : 'down'}`;
    el.innerHTML = `<i class="bi bi-arrow-${isPositive ? 'up' : 'down'}"></i> <span>${Math.abs(growth)}%</span> vs last period`;
}

// Load revenue trend chart
async function loadRevenueTrend() {
    try {
        const period = document.getElementById('trendPeriod').value;
        const response = await apiRequest(`/analytics/revenue-trends?period=${period}`);
        
        if (response.success) {
            const data = response.data;
            const labels = data.map(d => d.date);
            const revenues = data.map(d => d.revenue);
            const orders = data.map(d => d.orders);

            const ctx = document.getElementById('revenueChart').getContext('2d');
            
            if (revenueChart) revenueChart.destroy();
            
            revenueChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Revenue (₹)',
                            data: revenues,
                            borderColor: '#6366f1',
                            backgroundColor: 'rgba(99, 102, 241, 0.1)',
                            fill: true,
                            tension: 0.4,
                            yAxisID: 'y'
                        },
                        {
                            label: 'Orders',
                            data: orders,
                            borderColor: '#10b981',
                            backgroundColor: 'transparent',
                            tension: 0.4,
                            yAxisID: 'y1'
                        }
                    ]
                },
                options: {
                    responsive: true,
                    interaction: {
                        mode: 'index',
                        intersect: false
                    },
                    plugins: {
                        legend: {
                            position: 'top'
                        }
                    },
                    scales: {
                        y: {
                            type: 'linear',
                            display: true,
                            position: 'left',
                            ticks: {
                                callback: value => '₹' + value.toLocaleString()
                            }
                        },
                        y1: {
                            type: 'linear',
                            display: true,
                            position: 'right',
                            grid: {
                                drawOnChartArea: false
                            }
                        }
                    }
                }
            });
        }
    } catch (error) {
        console.error('Error loading revenue trend:', error);
    }
}

// Load order status chart
async function loadOrderStatus() {
    try {
        const response = await apiRequest('/analytics/order-status');
        
        if (response.success) {
            const data = response.data;
            const labels = data.map(d => d.status.charAt(0).toUpperCase() + d.status.slice(1));
            const counts = data.map(d => d.count);
            const colors = {
                'Paid': '#10b981',
                'Pending': '#f59e0b',
                'Refunded': '#ef4444',
                'Unknown': '#6b7280'
            };

            const ctx = document.getElementById('statusChart').getContext('2d');
            
            if (statusChart) statusChart.destroy();
            
            statusChart = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels,
                    datasets: [{
                        data: counts,
                        backgroundColor: labels.map(l => colors[l] || '#6b7280'),
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
    } catch (error) {
        console.error('Error loading order status:', error);
    }
}

// Load top customers chart
async function loadTopCustomers() {
    try {
        const response = await apiRequest('/analytics/top-customers?limit=5');
        
        if (response.success) {
            const data = response.data;
            const labels = data.map(d => d.name || d.email || 'Unknown');
            const values = data.map(d => parseFloat(d.totalSpent));

            const ctx = document.getElementById('customersChart').getContext('2d');
            
            if (customersChart) customersChart.destroy();
            
            customersChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Total Spent (₹)',
                        data: values,
                        backgroundColor: '#6366f1',
                        borderRadius: 8
                    }]
                },
                options: {
                    responsive: true,
                    indexAxis: 'y',
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        x: {
                            ticks: {
                                callback: value => '₹' + value.toLocaleString()
                            }
                        }
                    }
                }
            });
        }
    } catch (error) {
        console.error('Error loading top customers:', error);
    }
}

// Load top products chart
async function loadTopProducts() {
    try {
        const response = await apiRequest('/analytics/top-products?limit=5');
        
        if (response.success) {
            const data = response.data;
            const labels = data.map(d => d.title.substring(0, 20) + (d.title.length > 20 ? '...' : ''));
            const values = data.map(d => d.totalQuantity);

            const ctx = document.getElementById('productsChart').getContext('2d');
            
            if (productsChart) productsChart.destroy();
            
            productsChart = new Chart(ctx, {
                type: 'pie',
                data: {
                    labels,
                    datasets: [{
                        data: values,
                        backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
    } catch (error) {
        console.error('Error loading top products:', error);
    }
}

// Load recent orders
async function loadRecentOrders() {
    try {
        const response = await apiRequest('/analytics/orders?limit=5');
        
        if (response.success) {
            const tbody = document.querySelector('#recentOrdersTable tbody');
            tbody.innerHTML = '';

            response.data.forEach(order => {
                const customerName = order.customer 
                    ? `${order.customer.firstName || ''} ${order.customer.lastName || ''}`.trim() || order.email
                    : order.email || 'Guest';
                
                const statusClass = order.financialStatus === 'paid' ? 'badge-paid' 
                    : order.financialStatus === 'pending' ? 'badge-pending' 
                    : 'badge-refunded';

                tbody.innerHTML += `
                    <tr>
                        <td><strong>${order.orderNumber}</strong></td>
                        <td>${customerName}</td>
                        <td>${formatCurrency(order.totalPrice)}</td>
                        <td><span class="badge ${statusClass}">${order.financialStatus}</span></td>
                        <td>${formatDate(order.shopifyCreatedAt)}</td>
                    </tr>
                `;
            });
        }
    } catch (error) {
        console.error('Error loading recent orders:', error);
    }
}

// Navigation setup
function setupNavigation() {
    document.querySelectorAll('.nav-link[data-page]').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            navigateTo(page);
        });
    });
}

function navigateTo(page) {
    // Update nav
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    document.querySelector(`.nav-link[data-page="${page}"]`)?.classList.add('active');

    // Hide all content
    document.getElementById('dashboardContent').classList.add('d-none');
    document.getElementById('customersContent').classList.add('d-none');
    document.getElementById('ordersContent').classList.add('d-none');
    document.getElementById('productsContent').classList.add('d-none');
    document.getElementById('shopifyContent').classList.add('d-none');

    // Update title and show content
    const titles = {
        dashboard: 'Dashboard',
        customers: 'Customers',
        orders: 'Orders',
        products: 'Products',
        shopify: 'Shopify Connection'
    };
    document.getElementById('pageTitle').textContent = titles[page] || 'Dashboard';

    switch(page) {
        case 'dashboard':
            document.getElementById('dashboardContent').classList.remove('d-none');
            break;
        case 'customers':
            document.getElementById('customersContent').classList.remove('d-none');
            loadCustomers();
            break;
        case 'orders':
            document.getElementById('ordersContent').classList.remove('d-none');
            loadOrders();
            break;
        case 'products':
            document.getElementById('productsContent').classList.remove('d-none');
            loadProducts();
            break;
        case 'shopify':
            document.getElementById('shopifyContent').classList.remove('d-none');
            loadSyncHistory();
            break;
    }
}

// Load customers
async function loadCustomers(page = 1) {
    try {
        const response = await apiRequest(`/analytics/customers?page=${page}&limit=10`);
        
        if (response.success) {
            const tbody = document.querySelector('#customersTable tbody');
            tbody.innerHTML = '';

            response.data.forEach(customer => {
                const name = `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || '-';
                tbody.innerHTML += `
                    <tr>
                        <td>${name}</td>
                        <td>${customer.email || '-'}</td>
                        <td>${customer.phone || '-'}</td>
                        <td>${customer.ordersCount}</td>
                        <td>${formatCurrency(customer.totalSpent)}</td>
                        <td>${formatDate(customer.createdAt)}</td>
                    </tr>
                `;
            });

            renderPagination('customersPagination', response.pagination, loadCustomers);
        }
    } catch (error) {
        console.error('Error loading customers:', error);
    }
}

// Load orders
async function loadOrders(page = 1) {
    try {
        const startDate = document.getElementById('orderStartDate').value;
        const endDate = document.getElementById('orderEndDate').value;
        const status = document.getElementById('orderStatus').value;

        let url = `/analytics/orders?page=${page}&limit=10`;
        if (startDate) url += `&startDate=${startDate}`;
        if (endDate) url += `&endDate=${endDate}`;
        if (status) url += `&status=${status}`;

        const response = await apiRequest(url);
        
        if (response.success) {
            const tbody = document.querySelector('#ordersTable tbody');
            tbody.innerHTML = '';

            response.data.forEach(order => {
                const customerName = order.customer 
                    ? `${order.customer.firstName || ''} ${order.customer.lastName || ''}`.trim() || order.email
                    : order.email || 'Guest';
                
                const statusClass = order.financialStatus === 'paid' ? 'badge-paid' 
                    : order.financialStatus === 'pending' ? 'badge-pending' 
                    : 'badge-refunded';

                const fulfillClass = order.fulfillmentStatus === 'fulfilled' ? 'badge-fulfilled' : 'badge-pending';

                tbody.innerHTML += `
                    <tr>
                        <td><strong>${order.orderNumber}</strong></td>
                        <td>${customerName}</td>
                        <td>${order.itemCount}</td>
                        <td>${formatCurrency(order.totalPrice)}</td>
                        <td><span class="badge ${statusClass}">${order.financialStatus || 'unknown'}</span></td>
                        <td><span class="badge ${fulfillClass}">${order.fulfillmentStatus || 'unfulfilled'}</span></td>
                        <td>${formatDate(order.shopifyCreatedAt)}</td>
                    </tr>
                `;
            });

            renderPagination('ordersPagination', response.pagination, loadOrders);
        }
    } catch (error) {
        console.error('Error loading orders:', error);
    }
}

// Load products
async function loadProducts(page = 1) {
    try {
        const response = await apiRequest(`/analytics/products?page=${page}&limit=10`);
        
        if (response.success) {
            const tbody = document.querySelector('#productsTable tbody');
            tbody.innerHTML = '';

            response.data.forEach(product => {
                const statusClass = product.status === 'active' ? 'badge-paid' : 'badge-pending';
                tbody.innerHTML += `
                    <tr>
                        <td>
                            <div class="d-flex align-items-center gap-2">
                                ${product.imageUrl ? `<img src="${product.imageUrl}" width="40" height="40" style="object-fit:cover;border-radius:8px">` : ''}
                                <span>${product.title}</span>
                            </div>
                        </td>
                        <td>${product.productType || '-'}</td>
                        <td>${product.vendor || '-'}</td>
                        <td>${product.price ? formatCurrency(product.price) : '-'}</td>
                        <td>${product.inventoryQuantity}</td>
                        <td><span class="badge ${statusClass}">${product.status}</span></td>
                    </tr>
                `;
            });

            renderPagination('productsPagination', response.pagination, loadProducts);
        }
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

// Render pagination
function renderPagination(containerId, pagination, callback) {
    const container = document.getElementById(containerId);
    if (!pagination || pagination.pages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = '<ul class="pagination justify-content-center">';
    
    // Previous
    html += `<li class="page-item ${pagination.page === 1 ? 'disabled' : ''}">
        <a class="page-link" href="#" onclick="event.preventDefault(); ${callback.name}(${pagination.page - 1})">Previous</a>
    </li>`;
    
    // Pages
    for (let i = 1; i <= pagination.pages; i++) {
        if (i === 1 || i === pagination.pages || (i >= pagination.page - 2 && i <= pagination.page + 2)) {
            html += `<li class="page-item ${i === pagination.page ? 'active' : ''}">
                <a class="page-link" href="#" onclick="event.preventDefault(); ${callback.name}(${i})">${i}</a>
            </li>`;
        } else if (i === pagination.page - 3 || i === pagination.page + 3) {
            html += '<li class="page-item disabled"><span class="page-link">...</span></li>';
        }
    }
    
    // Next
    html += `<li class="page-item ${pagination.page === pagination.pages ? 'disabled' : ''}">
        <a class="page-link" href="#" onclick="event.preventDefault(); ${callback.name}(${pagination.page + 1})">Next</a>
    </li>`;
    
    html += '</ul>';
    container.innerHTML = html;
}

// Sync data
async function syncData() {
    try {
        const btn = document.querySelector('.btn-sync');
        btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Syncing...';
        btn.disabled = true;

        const response = await apiRequest('/shopify/sync', 'POST');
        
        if (response.success) {
            alert('Sync completed successfully!');
            // Reload dashboard
            await loadDashboardStats();
            await loadRevenueTrend();
            await loadRecentOrders();
        } else {
            alert(response.message || 'Sync failed');
        }
    } catch (error) {
        alert('Sync failed: ' + error.message);
    } finally {
        const btn = document.querySelector('.btn-sync');
        btn.innerHTML = '<i class="bi bi-arrow-repeat"></i> Sync Now';
        btn.disabled = false;
    }
}

// Connect Shopify
async function connectShopify() {
    const accessToken = document.getElementById('accessToken').value.trim();
    
    if (!accessToken) {
        alert('Please enter your Shopify access token');
        return;
    }

    try {
        const response = await apiRequest('/shopify/connect', 'POST', { accessToken });
        
        if (response.success) {
            alert('Shopify connected successfully! Starting initial sync...');
            checkConnectionStatus();
            syncData();
        } else {
            alert(response.message || 'Failed to connect');
        }
    } catch (error) {
        alert('Connection failed: ' + error.message);
    }
}

// Load sync history
async function loadSyncHistory() {
    try {
        const response = await apiRequest('/shopify/sync-logs');
        
        if (response.success && response.data.length > 0) {
            const container = document.getElementById('syncHistory');
            container.innerHTML = response.data.map(log => `
                <div class="d-flex justify-content-between align-items-center p-2 border-bottom">
                    <div>
                        <strong>${log.syncType}</strong>
                        <small class="text-muted d-block">${formatDate(log.startedAt)}</small>
                    </div>
                    <span class="badge ${log.status === 'COMPLETED' ? 'badge-paid' : log.status === 'FAILED' ? 'badge-refunded' : 'badge-pending'}">
                        ${log.status}
                    </span>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading sync history:', error);
    }
}

function toggleUserMenu() {
    // Simple logout for now
    if (confirm('Do you want to logout?')) {
        logout();
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', initDashboard);
