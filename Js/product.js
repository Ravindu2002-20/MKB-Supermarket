let allProducts = typeof products !== "undefined" ? products : [];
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

document.addEventListener("DOMContentLoaded", () => {
    renderProducts(allProducts);
});
