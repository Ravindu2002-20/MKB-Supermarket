let categories = [];
let products = [];
let editingProductId = null;
let currentPage = 1;
let totalPages = 1;

document.addEventListener("DOMContentLoaded", () => {
    // Ensure dashboard is shown on load
    showSection('dashboard');

    loadCategories();
    loadProducts();

    document.getElementById("addProductBtn").addEventListener("click", addProduct);
    document.getElementById("updateProductBtn").addEventListener("click", updateProduct);
    document.getElementById("cancelBtn").addEventListener("click", cancelEdit);

    // Section switching
    document.querySelectorAll('.admin-menu li[data-section]').forEach(item => {
        item.addEventListener('click', () => {
            const section = item.getAttribute('data-section');
            showSection(section);
        });
    });

    // Load data for dashboard and other sections
    loadDashboardStats();
    loadOrders();
    loadMessages();
    loadCustomers();

    // Socket.io for real-time updates
    const socket = io('http://localhost:3000');

    socket.on('orderUpdated', (data) => {
        console.log('Order updated:', data);
        loadOrders();
        loadDashboardStats();
    });

    socket.on('orderDeleted', (data) => {
        console.log('Order deleted:', data);
        loadOrders();
        loadDashboardStats();
    });

    socket.on('newMessage', (message) => {
        console.log('New message:', message);
        loadMessages();
        loadDashboardStats();
    });

    socket.on('productAdded', (product) => {
        console.log('Product added:', product);
        loadProducts();
        loadDashboardStats();
    });

    socket.on('productUpdated', (product) => {
        console.log('Product updated:', product);
        loadProducts();
        loadDashboardStats();
    });

    socket.on('productDeleted', (product) => {
        console.log('Product deleted:', product);
        loadProducts();
        loadDashboardStats();
    });
});

// Removed auto-logout on refresh for admin users

// Logout function
function logout() {
    console.log("Logout function called");
    try {
        console.log("Removing loggedUser and token from localStorage");
        localStorage.removeItem("loggedUser");
        localStorage.removeItem("token");
        console.log("Redirecting to index.html");
        window.location.href = "index.html";
    } catch (error) {
        console.error("Error during logout:", error);
    }
}

function loadCategories() {
    fetch("http://localhost:3000/api/categories")
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                categories = data.categories;
                populateCategorySelect();
            }
        });
}

function populateCategorySelect() {
    const select = document.getElementById("productCategory");
    select.innerHTML = '<option value="">Select Category</option>';
    categories.forEach(cat => {
        const option = document.createElement("option");
        option.value = cat.id;
        option.textContent = cat.name;
        select.appendChild(option);
    });
}

function loadProducts(page = 1) {
    fetch(`http://localhost:3000/api/products?page=${page}&limit=10`)
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                products = data.products;
                totalPages = data.totalPages;
                currentPage = data.currentPage;
                renderProductsTable();
                renderPagination();
            }
        });
}

function renderProductsTable() {
    const tbody = document.querySelector("#productsTable tbody");
    tbody.innerHTML = "";
    products.forEach(product => {
        const categoryName = categories.find(c => c.id == product.category)?.name || "Unknown";
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${product.id}</td>
            <td>${product.name}</td>
            <td>Rs. ${product.price}</td>
            <td>${categoryName}</td>
            <td>
                <button class="btn btn-warning btn-sm" onclick="editProduct(${product.id})">
                    <i class="fas fa-edit"></i> Edit
                </button>
                <button class="btn btn-danger btn-sm" onclick="deleteProduct(${product.id})">
                    <i class="fas fa-trash"></i> Delete
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function renderPagination() {
    const paginationContainer = document.getElementById("productsPagination");
    paginationContainer.innerHTML = "";

    if (totalPages <= 1) return;

    // Previous button
    const prevBtn = document.createElement("button");
    prevBtn.className = "btn btn-secondary btn-sm";
    prevBtn.textContent = "Previous";
    prevBtn.disabled = currentPage === 1;
    prevBtn.onclick = () => loadProducts(currentPage - 1);
    paginationContainer.appendChild(prevBtn);

    // Page numbers
    for (let i = 1; i <= totalPages; i++) {
        const pageBtn = document.createElement("button");
        pageBtn.className = `btn btn-sm ${i === currentPage ? 'btn-primary' : 'btn-secondary'}`;
        pageBtn.textContent = i;
        pageBtn.onclick = () => loadProducts(i);
        paginationContainer.appendChild(pageBtn);
    }

    // Next button
    const nextBtn = document.createElement("button");
    nextBtn.className = "btn btn-secondary btn-sm";
    nextBtn.textContent = "Next";
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.onclick = () => loadProducts(currentPage + 1);
    paginationContainer.appendChild(nextBtn);
}

function addProduct() {
    const token = localStorage.getItem("token");
    const form = document.querySelector(".admin-form");
    const name = form.querySelector("input[type='text']").value;
    const price = form.querySelector("input[type='number']").value;
    const imageInput = form.querySelector("input[type='file']");
    const category = document.getElementById("productCategory").value;
    // optional extended fields if present
    const descriptionEl = form.querySelector("textarea[name='description']");
    const stockEl = form.querySelector("input[name='stock']");
    const statusEl = form.querySelector("select[name='status']");
    const skuEl = form.querySelector("input[name='sku']");

    if (!name || !price || !category) {
        alert("Please fill all fields");
        return;
    }

    const fd = new FormData();
    fd.append('name', name);
    fd.append('price', price);
    fd.append('category', category);
    if (descriptionEl) fd.append('description', descriptionEl.value || '');
    if (stockEl) fd.append('stock', stockEl.value || 0);
    if (statusEl) fd.append('status', statusEl.value || 'active');
    if (skuEl) fd.append('sku', skuEl.value || '');
    if (imageInput && imageInput.files && imageInput.files[0]) {
        fd.append('image', imageInput.files[0]);
    }

    fetch("http://localhost:3000/api/products", {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: fd
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            loadProducts(currentPage);
            loadDashboardStats();
            clearForm();
        } else {
            alert(data.message || "Error adding product");
        }
    })
    .catch(() => alert("Error adding product"));
}

function editProduct(id) {
    const product = products.find(p => p.id == id);
    if (!product) return;

    document.querySelector("input[type='text']").value = product.name;
    document.querySelector("input[type='number']").value = product.price;
    document.getElementById("productCategory").value = product.category;

    editingProductId = id;
    document.getElementById("addProductBtn").style.display = "none";
    document.getElementById("updateProductBtn").style.display = "inline";
    document.getElementById("cancelBtn").style.display = "inline";
}

function updateProduct() {
    const token = localStorage.getItem("token");
    const form = document.querySelector(".admin-form");
    const name = form.querySelector("input[type='text']").value;
    const price = form.querySelector("input[type='number']").value;
    const imageInput = form.querySelector("input[type='file']");
    const category = document.getElementById("productCategory").value;
    const descriptionEl = form.querySelector("textarea[name='description']");
    const stockEl = form.querySelector("input[name='stock']");
    const statusEl = form.querySelector("select[name='status']");
    const skuEl = form.querySelector("input[name='sku']");

    if (!name || !price || !category) {
        alert("Please fill all fields");
        return;
    }

    const fd = new FormData();
    fd.append('name', name);
    fd.append('price', price);
    fd.append('category', category);
    if (descriptionEl) fd.append('description', descriptionEl.value || '');
    if (stockEl) fd.append('stock', stockEl.value || 0);
    if (statusEl) fd.append('status', statusEl.value || 'active');
    if (skuEl) fd.append('sku', skuEl.value || '');
    if (imageInput && imageInput.files && imageInput.files[0]) {
        fd.append('image', imageInput.files[0]);
    }

    fetch(`http://localhost:3000/api/products/${editingProductId}`, {
        method: "PUT",
        headers: { "Authorization": `Bearer ${token}` },
        body: fd
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            loadProducts(currentPage);
            loadDashboardStats();
            cancelEdit();
        } else {
            alert(data.message || "Error updating product");
        }
    })
    .catch(() => alert("Error updating product"));
}

function deleteProduct(id) {
    if (!confirm("Are you sure you want to delete this product?")) return;
    const token = localStorage.getItem("token");

    fetch(`http://localhost:3000/api/products/${id}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            loadProducts(currentPage);
            loadDashboardStats();
        } else {
            alert(data.message || "Error deleting product");
        }
    })
    .catch(() => alert("Error deleting product"));
}

function cancelEdit() {
    clearForm();
    editingProductId = null;
    document.getElementById("addProductBtn").style.display = "inline";
    document.getElementById("updateProductBtn").style.display = "none";
    document.getElementById("cancelBtn").style.display = "none";
}

function clearForm() {
    document.querySelector("input[type='text']").value = "";
    document.querySelector("input[type='number']").value = "";
    document.querySelector("input[type='file']").value = "";
    document.getElementById("productCategory").value = "";
}

// Section switching
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.admin-section').forEach(sec => {
        sec.style.display = 'none';
    });
    // Show selected section
    document.getElementById(sectionName + '-section').style.display = 'block';
    // Update active menu
    document.querySelectorAll('.admin-menu li').forEach(li => {
        li.classList.remove('active');
    });
    document.querySelector(`.admin-menu li[data-section="${sectionName}"]`).classList.add('active');
}

// Load orders
function loadOrders() {
    const token = localStorage.getItem("token");
    fetch("http://localhost:3000/api/orders", {
        headers: { "Authorization": `Bearer ${token}` }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                renderOrdersTable(data.orders);
            }
        });
}

function renderOrdersTable(orders) {
    const tbody = document.querySelector("#ordersTable tbody");
    tbody.innerHTML = "";
    orders.forEach(order => {
        const row = document.createElement("tr");
        let actions = '';
        if (order.status === 'pending') {
            actions += '<button class="btn btn-primary btn-sm" onclick="updateOrderStatus(' + order.id + ', \'ready\')">Mark Ready</button> ';
        } else if (order.status === 'ready') {
            actions += '<button class="btn btn-success btn-sm" onclick="updateOrderStatus(' + order.id + ', \'done\')">Mark Done</button> ';
        } else if (order.status === 'done') {
            actions += '<button class="btn btn-danger btn-sm" onclick="removeOrder(' + order.id + ')">Remove</button> ';
        }
        row.innerHTML = `
            <td>${order.id}</td>
            <td>${order.customer_name}</td>
            <td>${order.order_type}</td>
            <td>${order.address}</td>
            <td>${new Date(order.date).toLocaleDateString()}</td>
            <td>${order.status.charAt(0).toUpperCase() + order.status.slice(1)}</td>
            <td>${actions}</td>
        `;
        tbody.appendChild(row);
    });
}

function updateOrderStatus(id, status) {
    const token = localStorage.getItem("token");
    fetch(`http://localhost:3000/api/orders/${id}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ status })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            loadOrders();
            loadDashboardStats();
        } else {
            alert("Error updating status");
        }
    });
}

function removeOrder(id) {
    if (!confirm("Are you sure you want to remove this completed order?")) return;

    const token = localStorage.getItem("token");
    fetch(`http://localhost:3000/api/orders/${id}`, {
        method: "DELETE",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            loadOrders();
            loadDashboardStats();
        } else {
            alert("Error removing order");
        }
    });
}

// Load messages
function loadMessages() {
    const token = localStorage.getItem("token");
    fetch("http://localhost:3000/api/messages", {
        headers: { "Authorization": `Bearer ${token}` }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                renderMessages(data.messages);
            }
        });
}

function renderMessages(messages) {
    const container = document.getElementById("messagesContainer");
    container.innerHTML = "";
    messages.forEach(msg => {
        const card = document.createElement("div");
        card.className = "message-card" + (msg.status === 'unread' ? ' unread' : '');
        const statusText = msg.status === 'unread' ? 'Mark as Read' : 'Mark as Unread';
        const statusAction = msg.status === 'unread' ? 'read' : 'unread';
        card.innerHTML = `
            <p><strong>From:</strong> ${msg.name} (${msg.email})</p>
            <p><strong>Subject:</strong> ${msg.subject}</p>
            <p><strong>Date:</strong> ${new Date(msg.date).toLocaleDateString()}</p>
            <p>${msg.message}</p>
            <div class="message-actions">
                <button class="btn btn-secondary btn-sm" onclick="updateMessageStatus(${msg.id}, '${statusAction}')">${statusText}</button>
                <button class="btn btn-danger btn-sm" onclick="deleteMessage(${msg.id})">Delete</button>
            </div>
        `;
        container.appendChild(card);
    });
}

function updateMessageStatus(id, status) {
    const token = localStorage.getItem("token");
    fetch(`http://localhost:3000/api/messages/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ status })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            loadMessages();
            loadDashboardStats();
        } else {
            alert("Error updating message status");
        }
    });
}

function deleteMessage(id) {
    if (!confirm("Are you sure you want to delete this message?")) return;
    const token = localStorage.getItem("token");

    fetch(`http://localhost:3000/api/messages/${id}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            loadMessages();
            loadDashboardStats();
        } else {
            alert("Error deleting message");
        }
    });
}

// Load customers
function loadCustomers() {
    const token = localStorage.getItem("token");
    fetch("http://localhost:3000/api/customers", {
        headers: { "Authorization": `Bearer ${token}` }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                renderCustomersTable(data.customers);
            }
        });
}

function renderCustomersTable(customers) {
    const tbody = document.querySelector("#customersTable tbody");
    tbody.innerHTML = "";
    customers.forEach((customer, index) => {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${customer.name}</td>
            <td>${customer.email}</td>
            <td>${customer.phone}</td>
            <td>
                <button class="btn btn-danger btn-sm" onclick="deleteCustomer(${customer.id})">
                    <i class="fas fa-trash"></i> Delete
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function deleteCustomer(id) {
    if (!confirm("Are you sure you want to delete this customer?")) return;

    const token = localStorage.getItem("token");
    fetch(`http://localhost:3000/api/customers/${id}`, {
        method: "DELETE",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            loadCustomers();
            loadDashboardStats();
        } else {
            alert("Error deleting customer: " + data.message);
        }
    });
}

// Load dashboard statistics
function loadDashboardStats() {
    // Load total products (public)
    fetch("http://localhost:3000/api/products?limit=1")
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                document.getElementById("totalProducts").textContent = data.total;
            }
        });

    const token = localStorage.getItem("token");

    // Load total orders (admin)
    fetch("http://localhost:3000/api/orders", {
        headers: { "Authorization": `Bearer ${token}` }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                document.getElementById("totalOrders").textContent = data.orders.length;
            }
        });

    // Load total customers (admin)
    fetch("http://localhost:3000/api/customers", {
        headers: { "Authorization": `Bearer ${token}` }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                document.getElementById("totalCustomers").textContent = data.customers.length;
            }
        });

    // Load total messages (admin)
    fetch("http://localhost:3000/api/messages", {
        headers: { "Authorization": `Bearer ${token}` }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                document.getElementById("totalMessages").textContent = data.messages.length;
            }
        });
}