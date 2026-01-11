let allProducts = [];
let allCategories = [];
let currentPage = 1;
let totalPages = 1;
const productsGrid = document.getElementById("productsGrid");
const pagination = document.getElementById("pagination");

function renderProducts(list) {
    productsGrid.innerHTML = "";

    if (!list || list.length === 0) {
        productsGrid.innerHTML = "<p>No products found.</p>";
        pagination.innerHTML = "";
        return;
    }

    list.forEach(product => {
        const card = document.createElement("div");
        card.className = "product-card";

        card.innerHTML = `
            <h3>${product.name}</h3>
            <p class="price">Rs. ${Number(product.price).toFixed(2)}</p>
            <button class="btn btn-primary" onclick="addToCart(${product.id}, '${product.name}', ${product.price})">
                Add to Cart
            </button>
        `;

        productsGrid.appendChild(card);
    });

    renderPagination();
}

function renderPagination() {
    pagination.innerHTML = "";
    if (totalPages <= 1) return;

    const prevBtn = document.createElement("button");
    prevBtn.className = "btn btn-secondary";
    prevBtn.textContent = "Previous";
    prevBtn.disabled = currentPage === 1;
    prevBtn.onclick = () => changePage(currentPage - 1);
    pagination.appendChild(prevBtn);

    for (let i = 1; i <= totalPages; i++) {
        const pageBtn = document.createElement("button");
        pageBtn.className = `btn ${i === currentPage ? 'btn-primary' : 'btn-secondary'}`;
        pageBtn.textContent = i;
        pageBtn.onclick = () => changePage(i);
        pagination.appendChild(pageBtn);
    }

    const nextBtn = document.createElement("button");
    nextBtn.className = "btn btn-secondary";
    nextBtn.textContent = "Next";
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.onclick = () => changePage(currentPage + 1);
    pagination.appendChild(nextBtn);
}

function changePage(page) {
    currentPage = page;
    filterProducts();
}

function refreshProducts() {
    const category = document.getElementById("categoryFilter").value;
    const sort = document.getElementById("sortFilter").value;
    const search = document.getElementById("productSearchInput").value.trim();
    fetchProducts(category, sort, currentPage, search);
}

function populateCategoryFilter() {
    const select = document.getElementById("categoryFilter");
    select.innerHTML = '<option value="all">All Categories</option>';
    allCategories.forEach(category => {
        const option = document.createElement("option");
        option.value = category.id;
        option.textContent = category.name;
        select.appendChild(option);
    });
}

function filterProducts() {
    const category = document.getElementById("categoryFilter").value;
    const sort = document.getElementById("sortFilter").value;
    const search = document.getElementById("productSearchInput").value.trim();
    currentPage = 1; // Reset to first page when filtering
    fetchProducts(category, sort, currentPage, search);
}

function fetchCategories() {
    return fetch("http://localhost:3000/api/categories")
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                allCategories = data.categories;
                populateCategoryFilter();
            } else {
                console.error("Failed to fetch categories, using sample data");
                loadSampleCategories();
            }
        })
        .catch(err => {
            console.error("Fetch categories failed, using sample data", err);
            loadSampleCategories();
        });
}

function loadSampleCategories() {
    allCategories = [
        { id: 1, name: 'Fruits & Vegetables', image: 'assets/fruits-veg.jpeg', description: 'Fresh fruits and vegetables' },
        { id: 2, name: 'Dairy', image: 'assets/dairy.jpeg', description: 'Milk, cheese, yogurt and more' },
        { id: 3, name: 'Meat', image: 'assets/meat.jpeg', description: 'Fresh meat and poultry' },
        { id: 4, name: 'Bakery', image: 'assets/bakery.jpeg', description: 'Bread, cakes, pastries' },
        { id: 5, name: 'Beverages', image: 'assets/beverages.jpeg', description: 'Drinks and refreshments' },
        { id: 6, name: 'Grocery', image: 'assets/snacks.jpeg', description: 'Chips, nuts, sweets' },
        { id: 7, name: 'Household', image: 'assets/household.jpeg', description: 'Cleaning and household items' },
        { id: 8, name: 'Personal Care', image: 'assets/personal-care.jpeg', description: 'Health and beauty products' }
    ];
    populateCategoryFilter();
}

function fetchProducts(category = 'all', sort = '', page = 1, search = '') {
    let url = "http://localhost:3000/api/products";
    const params = new URLSearchParams();
    if (category !== 'all') params.append('category', category);
    if (sort) params.append('sort', sort);
    if (search) params.append('search', search);
    params.append('page', page);
    params.append('limit', 12);
    if (params.toString()) url += '?' + params.toString();

    fetch(url)
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                allProducts = data.products;
                totalPages = data.totalPages;
                currentPage = data.currentPage;
                renderProducts(allProducts);
                if (page === 1) applyUrlFilters();
            } else {
                console.error("Failed to fetch products, using sample data");
                loadSampleData();
            }
        })
        .catch(err => {
            console.error("Fetch failed, using sample data", err);
            loadSampleData();
        });
}

function loadSampleData() {
    allProducts = [
        { id: 1, name: 'Rice 5kg', price: 1200.00, image: '', category: 4 },
        { id: 2, name: 'Apple 1kg', price: 450.00, image: '', category: 1 },
        { id: 3, name: 'Carrot 500g', price: 150.00, image: '', category: 1 },
        { id: 4, name: 'Milk 1L', price: 250.00, image: '', category: 2 }
    ];
    totalPages = 1;
    currentPage = 1;
    renderProducts(allProducts);
}

function applyUrlFilters() {
    const urlParams = new URLSearchParams(window.location.search);
    const category = urlParams.get('category');
    const sort = urlParams.get('sort');
    if (category) {
        document.getElementById("categoryFilter").value = category;
    }
    if (sort) {
        document.getElementById("sortFilter").value = sort;
    }
    if (category || sort) {
        filterProducts();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    fetchCategories().then(() => {
        fetchProducts('all', '', 1, '');
    });

    // Socket.io for real-time updates
    const socket = io('http://localhost:3000');

    socket.on('productAdded', (product) => {
        console.log('Product added:', product);
        refreshProducts();
    });

    socket.on('productUpdated', (product) => {
        console.log('Product updated:', product);
        refreshProducts();
    });

    socket.on('productDeleted', (product) => {
        console.log('Product deleted:', product);
        refreshProducts();
    });

    // Auto-refresh products every 30 seconds as fallback
    setInterval(() => {
        refreshProducts();
    }, 30000);
});
