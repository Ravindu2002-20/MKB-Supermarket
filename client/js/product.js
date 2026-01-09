let allProducts = [];
let allCategories = [];
const productsGrid = document.getElementById("productsGrid");

function renderProducts(list) {
    productsGrid.innerHTML = "";

    if (!list || list.length === 0) {
        productsGrid.innerHTML = "<p>No products found.</p>";
        return;
    }

    list.forEach(product => {
        const card = document.createElement("div");
        card.className = "product-card";

        card.innerHTML = `
            <img src="${product.image}" alt="${product.name}">
            <h3>${product.name}</h3>
            <p class="price">Rs. ${Number(product.price).toFixed(2)}</p>
            <button class="btn btn-primary" onclick="addToCart(${product.id})">
                Add to Cart
            </button>
        `;

        productsGrid.appendChild(card);
    });
}

function populateCategoryFilter() {
    const select = document.getElementById("categoryFilter");
    select.innerHTML = '<option value="all">All Categories</option>';
    allCategories.forEach(category => {
        const option = document.createElement("option");
        option.value = category.name;
        option.textContent = category.name;
        select.appendChild(option);
    });
}

function filterProducts() {
    const search = document.getElementById("productSearchInput").value.toLowerCase();
    const category = document.getElementById("categoryFilter").value;

    const filtered = allProducts.filter(product => {
        const matchesSearch = product.name.toLowerCase().includes(search);
        const matchesCategory =
            category === "all" || product.category === category;

        return matchesSearch && matchesCategory;
    });

    renderProducts(filtered);
}

function fetchCategories() {
    return fetch("http://localhost:3000/api/categories")
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                allCategories = data.categories;
                populateCategoryFilter();
            } else {
                console.error("Failed to fetch categories");
            }
        })
        .catch(err => console.error(err));
}

function fetchProducts() {
    fetch("http://localhost:3000/api/products")
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                allProducts = data.products;
                renderProducts(allProducts);
                applyUrlFilters();
            } else {
                console.error("Failed to fetch products");
            }
        })
        .catch(err => console.error(err));
}

function applyUrlFilters() {
    const urlParams = new URLSearchParams(window.location.search);
    const category = urlParams.get('category');
    if (category) {
        document.getElementById("categoryFilter").value = category;
        filterProducts();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    fetchCategories().then(() => {
        fetchProducts();
    });
});
