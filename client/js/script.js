/* init */
document.addEventListener("DOMContentLoaded", function () {
    if (window.location.pathname === "/index.html") {
        showSection("home");
    }
    loadCategories();
});

// API base for all requests (handles dynamic port)
const API_BASE = window.API_BASE || window.location.origin;

/* section switching */
function showSection(sectionId) {
    const sections = document.querySelectorAll(".section");
    sections.forEach(sec => {
        sec.style.display = sec.id === sectionId ? "block" : "none";
    });
    window.scrollTo(0, 0);
}

// Safe handling on load/refresh without forced redirects
// Supports post-login redirect and hash scrolling

document.addEventListener("DOMContentLoaded", () => {
    const redirect = localStorage.getItem('postLoginRedirect');
    if (redirect) {
        localStorage.removeItem('postLoginRedirect');
        window.location.hash = redirect;
    } else {
        const hash = window.location.hash;
        if (hash) {
            const target = document.querySelector(hash);
            if (target) target.scrollIntoView({ behavior: "smooth" });
        }
    }
});

/* mobile menu */
function toggleMobileMenu() {
    const menu = document.querySelector(".nav-menu");
    if (menu) menu.classList.toggle("active");
}

/* search */
function searchProducts() {
    const searchValue = document.getElementById("searchInput").value.toLowerCase();
    const products = document.querySelectorAll(".product-card");

    products.forEach(product => {
        const name = product.querySelector("h3").innerText.toLowerCase();
        product.style.display = name.includes(searchValue) ? "block" : "none";
    });
}

/* filter */
function filterProducts() {
    const brand = document.getElementById("filterBrand").value;
    const price = document.getElementById("filterPrice").value;
    const products = document.querySelectorAll(".product-card");

    products.forEach(product => {
        const productBrand = product.getAttribute("data-brand");
        const productPrice = parseFloat(product.getAttribute("data-price"));
        let visible = true;

        if (brand !== "all" && productBrand !== brand) visible = false;
        if (price !== "all") {
            if (price === "low" && productPrice > 500) visible = false;
            if (price === "mid" && (productPrice < 500 || productPrice > 2000)) visible = false;
            if (price === "high" && productPrice < 2000) visible = false;
        }

        product.style.display = visible ? "block" : "none";
    });
}

/* carousel */
let slideIndex = 0;
let autoSlideInterval = null;
const AUTO_SLIDE_DELAY = 5000; // 5 seconds

initCarousel();

function initCarousel() {
    showSlide(slideIndex);
    startAutoSlide();
}

function changeSlide(step) {
    slideIndex += step;
    showSlide(slideIndex);
    resetAutoSlide();
}

function showSlide(n) {
    const slides = document.querySelectorAll(".carousel-slide");
    const totalSlides = slides.length;

    if (totalSlides === 0) return;

    if (n >= totalSlides) slideIndex = 0;
    if (n < 0) slideIndex = totalSlides - 1;

    slides.forEach(slide => slide.classList.remove("active"));
    slides[slideIndex].classList.add("active");
}

function startAutoSlide() {
    autoSlideInterval = setInterval(() => {
        slideIndex++;
        showSlide(slideIndex);
    }, AUTO_SLIDE_DELAY);
}

function resetAutoSlide() {
    clearInterval(autoSlideInterval);
    startAutoSlide();
}

/* cart */
function toggleCart() {
    const cartSidebar = document.getElementById("cartSidebar");
    cartSidebar.classList.toggle("active");
}

function addToCart(id, name, price) {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];
    const existing = cart.find(item => item.id === id);

    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({ id, name, price, quantity: 1 });
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartDisplay();
}

function updateCartDisplay() {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const cartBody = document.getElementById("cartItems");
    const totalElement = document.getElementById("cartTotal");
    const badge = document.getElementById("cartBadge");

    if (!cartBody) return;

    cartBody.innerHTML = "";
    let total = 0;
    let count = 0;

    cart.forEach(item => {
        total += item.price * item.quantity;
        count += item.quantity;

        const row = document.createElement("div");
        row.className = "cart-item";
        row.innerHTML = `
            <p>${item.name} (x${item.quantity})</p>
            <p>Rs. ${item.price * item.quantity}</p>
        `;
        cartBody.appendChild(row);
    });

    totalElement.innerText = "Rs. " + total;
    badge.innerText = count;

    if (cart.length === 0) {
        cartBody.innerHTML = "<p class='empty-cart'>Your cart is empty.</p>";
    }
}

document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("cartBody")) {
        renderCart();
    }
});


/* load categories */
function loadCategories() {
    fetch(`${API_BASE}/api/categories`)
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                displayCategories(data.categories);
            } else {
                console.error("Failed to load categories");
            }
        })
        .catch(err => {
            console.error("Error fetching categories:", err);
        });
}

function displayCategories(categories) {
    const grid = document.getElementById("categoriesGrid");
    if (!grid) return;

    grid.innerHTML = "";
    categories.forEach(category => {
        const card = document.createElement("div");
        card.className = "category-card";
        card.onclick = () => window.location.href = `products.html?category=${category.id}`;
        card.innerHTML = `
            <img src="${category.image}" alt="${category.name}">
            <div class="category-card-content">
                <h3>${category.name}</h3>
                <p>${category.description}</p>
            </div>
        `;
        grid.appendChild(card);
    });
}

/* checkout */
function checkout() {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const user = JSON.parse(localStorage.getItem("loggedUser"));
    const token = localStorage.getItem("token");

    if (cart.length === 0) {
        alert("Your cart is empty.");
        return;
    }

    if (!user) {
        alert("Please login to checkout.");
        showLogin();
        return;
    }

    // Simple checkout form (in real app, have a proper checkout page)
    const orderType = prompt("Order type: pickup or cash_on_delivery");
    const address = prompt("Delivery address:");

    if (!orderType || !address) {
        alert("Order cancelled.");
        return;
    }

    const items = cart.map(item => ({ id: item.id, quantity: item.quantity, price: item.price }));

    fetch(`${API_BASE}/api/orders`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ order_type: orderType, address, items })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            alert("Order placed successfully!");
            localStorage.removeItem("cart");
            updateCartDisplay();
        } else {
            alert(data.message);
        }
    })
    .catch(err => {
        console.error(err);
        alert("Checkout failed.");
    });
}

/* login modal */
const ADMIN_REDIRECT_URL = "admin.html";

function showLogin() {
    document.getElementById("loginModal").style.display = "flex";
    document.getElementById("loginForm").reset();
}

function closeLogin() {
    document.getElementById("loginModal").style.display = "none";
}

function handleLogin(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;

    const email = document.getElementById("username").value.trim();
    const password = document.getElementById("loginpassword").value.trim();

    fetch(`${API_BASE}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    })
    .then(res => res.json())
    .then(data => {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        if (data.success) {
            localStorage.setItem("loggedUser", JSON.stringify(data.user));
            localStorage.setItem("token", data.token);
            updateLoginUI();
            closeLogin();
            // Post-login redirect (e.g., to contact section)
            const redirect = localStorage.getItem('postLoginRedirect');
            if (redirect) {
                localStorage.removeItem('postLoginRedirect');
                window.location.hash = redirect;
                return;
            }
            // Redirect admin to admin panel
            if (data.user.role === 'admin') {
                window.location.href = ADMIN_REDIRECT_URL;
            }
        } else {
            showErrorMessage("loginMessage", data.message);
        }
    })
    .catch(err => {
        console.error(err);
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        showErrorMessage("loginMessage", "Backend connection failed");
    });
}

function updateLoginUI() {
    const loginBtn = document.getElementById("loginBtn");
    const userDropdown = document.getElementById("userDropdown");
    const dropdownMenu = document.getElementById("dropdownMenu");
    const user = JSON.parse(localStorage.getItem("loggedUser"));

    if (user) {
        loginBtn.innerHTML = `<i class="fas fa-user"></i><span class="desktop-only">${user.name}</span><i class="fas fa-chevron-down" style="margin-left: 4px;"></i>`;
        loginBtn.onclick = toggleDropdown;
        dropdownMenu.style.display = "none"; // Ensure hidden initially
    } else {
        loginBtn.innerHTML = `<i class="fas fa-user"></i><span class="desktop-only">Login</span>`;
        loginBtn.onclick = showLogin;
        dropdownMenu.style.display = "none";
    }
}

function toggleDropdown() {
    const dropdownMenu = document.getElementById("dropdownMenu");
    const isVisible = dropdownMenu.style.display === "block";
    dropdownMenu.style.display = isVisible ? "none" : "block";
}

// Close dropdown when clicking outside
document.addEventListener("click", function(event) {
    const userDropdown = document.getElementById("userDropdown");
    const dropdownMenu = document.getElementById("dropdownMenu");
    if (userDropdown && !userDropdown.contains(event.target)) {
        dropdownMenu.style.display = "none";
    }
});

function goToMyAccount() {
    const user = JSON.parse(localStorage.getItem("loggedUser"));
    if (user) {
        window.location.href = "my-account.html";
    } else {
        showLogin();
    }
}

function handleMyAccountClick() {
    goToMyAccount();
}

function showErrorMessage(elementId, message) {
    const element = document.getElementById(elementId);
    element.className = "error-message";
    element.textContent = message;
    setTimeout(() => element.textContent = "", 5000);
}

function showSuccessMessage(elementId, message) {
    const element = document.getElementById(elementId);
    element.className = "success-message";
    element.textContent = message;
    setTimeout(() => element.textContent = "", 5000);
}

function showLogoutConfirm() {
    const modal = document.createElement("div");
    modal.id = "logoutModal";
    modal.style.position = "fixed";
    modal.style.top = "0";
    modal.style.left = "0";
    modal.style.width = "100%";
    modal.style.height = "100%";
    modal.style.background = "rgba(0, 0, 0, 0.6)";
    modal.style.display = "flex";
    modal.style.justifyContent = "center";
    modal.style.alignItems = "center";
    modal.style.zIndex = "1000";

    const box = document.createElement("div");
    box.style.background = "#fff";
    box.style.padding = "30px";
    box.style.borderRadius = "12px";
    box.style.textAlign = "center";
    box.style.boxShadow = "0 8px 25px rgba(0,0,0,0.3)";
    box.style.maxWidth = "400px";
    box.style.width = "90%";
    box.style.fontFamily = "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif";

    box.innerHTML = `
        <p style="font-size:18px; margin-bottom:25px; color:#333;">
            Are you sure you want to log out?
        </p>
        <button id="confirmLogout" 
            style="padding:10px 20px; margin-right:15px; background-color:#10b981; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:16px; transition:0.3s;">
            Yes
        </button>
        <button id="cancelLogout" 
            style="padding:10px 20px; background-color:#f87171; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:16px; transition:0.3s;">
            No
        </button>
    `;

    // Hover effects
    const confirmBtn = box.querySelector("#confirmLogout");
    const cancelBtn = box.querySelector("#cancelLogout");

    confirmBtn.onmouseenter = () => confirmBtn.style.opacity = "0.85";
    confirmBtn.onmouseleave = () => confirmBtn.style.opacity = "1";

    cancelBtn.onmouseenter = () => cancelBtn.style.opacity = "0.85";
    cancelBtn.onmouseleave = () => cancelBtn.style.opacity = "1";

    modal.appendChild(box);
    document.body.appendChild(modal);

    document.getElementById("confirmLogout").onclick = () => {
        logout();
        modal.remove();
    };
    document.getElementById("cancelLogout").onclick = () => modal.remove();
}

function logout() {
    localStorage.removeItem("loggedUser");
    localStorage.removeItem("token");
    window.location.href = "index.html";
}

document.addEventListener("DOMContentLoaded", () => {
    if (localStorage.getItem("loggedUser")) {
        updateLoginUI();
    }
});


/* register modal */
function showRegister() {
    document.getElementById("registerModal").style.display = "flex";
    document.getElementById("registerForm").reset();
}

function closeRegister() {
    document.getElementById("registerModal").style.display = "none";
    document.getElementById("loginModal").style.display = "none";
}

function handleRegister(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;

    const data = {
        name: document.getElementById("name").value,
        email: document.getElementById("email").value,
        phone: document.getElementById("phone").value,
        password: document.getElementById("registerPassword").value
    };

    fetch(`${API_BASE}/api/register`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    })
    .then(response => response.json())
    .then(result => {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        if (result.success) {
            showSuccessMessage("registerMessage", result.message);
            localStorage.setItem("token", result.token);
            // Auto login after register
            localStorage.setItem("loggedUser", JSON.stringify({ id: result.userId, name: data.name, email: data.email, role: 'customer' }));
            updateLoginUI();
            setTimeout(() => {
                closeRegister();
            }, 3000);
        } else {
            showErrorMessage("registerMessage", result.message);
        }
    })
    .catch(error => {
        console.error(error);
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        showErrorMessage("registerMessage", "Backend connection failed");
    });
}

/* contact form */
function submitContactForm(event) {
    event.preventDefault();

    const token = localStorage.getItem('token');
    if (!token) {
        localStorage.setItem('postLoginRedirect', '#contact');
        showLogin();
        return;
    }

    const form = event.target;
    const formData = new FormData(form);
    const data = {
        subject: formData.get('subject'),
        message: formData.get('message')
    };

    fetch(`${API_BASE}/api/messages`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(data)
    })
    .then(res => res.json())
    .then(result => {
        if (result.success) {
            alert("Message sent successfully.");
            form.reset();
        } else {
            alert(result.message);
        }
    })
    .catch(err => {
        console.error(err);
        alert("Failed to send message.");
    });
}

/* newsletter */
function subscribeNewsletter(event) {
    event.preventDefault();
    closeNewsletter();
}

function closeNewsletter() {
    document.getElementById("newsletterModal").style.display = "none";
}

updateCartDisplay();
