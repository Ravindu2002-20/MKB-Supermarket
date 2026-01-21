/* init */
document.addEventListener("DOMContentLoaded", function () {
    if (globalThis.location.pathname === "/index.html") {
        showSection("home");
    }
    loadCategories();

    // Debug: Check FontAwesome loading
    console.log('Checking FontAwesome load...');
    setTimeout(() => {
        const testIcon = document.createElement('i');
        testIcon.className = 'fas fa-shopping-cart';
        testIcon.style.position = 'absolute';
        testIcon.style.left = '-9999px';
        document.body.appendChild(testIcon);
        const computedStyle = globalThis.getComputedStyle(testIcon);
        console.log('FontAwesome test icon font-family:', computedStyle.fontFamily);
        console.log('FontAwesome test icon content:', computedStyle.content);
        if (computedStyle.fontFamily.includes('Font Awesome') || computedStyle.content !== 'normal') {
            console.log('FontAwesome appears to be loaded correctly.');
        } else {
            console.error('FontAwesome may not be loaded. Check network or CDN link.');
        }
        testIcon.remove();
    }, 2000);
});

// API base for all requests (handles dynamic port)
const API_BASE = globalThis.API_BASE || `http://${globalThis.location.hostname}:3000`;

/* section switching */
function showSection(sectionId) {
    const sections = document.querySelectorAll(".section");
    sections.forEach(sec => {
        sec.style.display = sec.id === sectionId ? "block" : "none";
    });
    globalThis.scrollTo(0, 0);
}

// Safe handling on load/refresh without forced redirects
// Supports post-login redirect and hash scrolling

document.addEventListener("DOMContentLoaded", () => {
    const redirect = localStorage.getItem('postLoginRedirect');
    if (redirect) {
        localStorage.removeItem('postLoginRedirect');
        globalThis.location.hash = redirect;
    } else {
        const hash = globalThis.location.hash;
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

    if (products.length === 0) return; // No products to search on this page

    products.forEach(product => {
        const name = product.querySelector("h3").innerText.toLowerCase();
        product.style.display = name.includes(searchValue) ? "block" : "none";
    });
}

/* filter */
function filterProducts() {
    const filterBrandEl = document.getElementById("filterBrand");
    const filterPriceEl = document.getElementById("filterPrice");

    if (!filterBrandEl || !filterPriceEl) return; // Filters not present on this page

    const brand = filterBrandEl.value;
    const price = filterPriceEl.value;
    const products = document.querySelectorAll(".product-card");

    products.forEach(product => {
        const productBrand = product.dataset.brand;
        const productPrice = Number.parseFloat(product.dataset.price);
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
    createCarouselDots();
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

    updateCarouselDots();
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

function createCarouselDots() {
    const dotsContainer = document.getElementById("carouselDots");
    if (!dotsContainer) return;
    const slides = document.querySelectorAll(".carousel-slide");
    dotsContainer.innerHTML = "";
    slides.forEach((_, index) => {
        const dot = document.createElement("button");
        dot.className = "dot";
        dot.dataset.slide = index;
        dot.onclick = () => goToSlide(index);
        dotsContainer.appendChild(dot);
    });
}

function updateCarouselDots() {
    const dots = document.querySelectorAll(".dot");
    dots.forEach((dot, index) => {
        dot.classList.toggle("active", index === slideIndex);
    });
}

function goToSlide(n) {
    slideIndex = n;
    showSlide(slideIndex);
    resetAutoSlide();
}

/* cart */
function toggleCart() {
    const cartSidebar = document.getElementById("cartSidebar");
    cartSidebar.classList.toggle("active");
}

function addToCart(id, name, price, image = '') {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];
    const existing = cart.find(item => item.id === id);

    if (existing) {
        existing.quantity += 1;
        if (!existing.image) existing.image = image;
    } else {
        cart.push({ id, name, price, quantity: 1, image });
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartDisplay();
}

function removeFromCart(index) {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];
    if (index >= 0 && index < cart.length) {
        cart.splice(index, 1);
        localStorage.setItem("cart", JSON.stringify(cart));
        updateCartDisplay();
    }
}

function updateCartDisplay() {
    console.log('updateCartDisplay called, pathname:', globalThis.location.pathname);
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const cartBody = document.getElementById("cartItems");
    const totalElement = document.getElementById("cartTotal");
    const badge = document.getElementById("cartBadge");

    if (!cartBody) {
        console.log('cartBody not found, returning');
        return;
    }
    console.log('updateCartDisplay: overwriting cartItems with cart preview');

    cartBody.innerHTML = "";
    let total = 0;
    let count = 0;

    cart.forEach((item, index) => {
        total += item.price * item.quantity;
        count += item.quantity;

        const row = document.createElement("div");
        row.className = "cart-item";
        row.innerHTML = `
            <img src="${item.image || 'assets/default.jpg'}" alt="${item.name}" class="cart-item-image">
            <div class="cart-item-details">
                <p>${item.name} (x${item.quantity})</p>
                <p>Rs. ${item.price * item.quantity}</p>
            </div>
            <button onclick="removeFromCart(${index})" class="remove-btn">Remove</button>
        `;
        cartBody.appendChild(row);
    });

    if (totalElement) totalElement.innerText = "Rs. " + total;
    if (badge) badge.innerText = count;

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
                showErrorMessage("categoriesError", "Failed to load categories. Please refresh the page.");
            }
        })
        .catch(err => {
            console.error("Error fetching categories:", err);
            showErrorMessage("categoriesError", "Network error. Please check your connection and try again.");
        });
}

function displayCategories(categories) {
    const grid = document.getElementById("categoriesGrid");
    if (!grid) return;

    grid.innerHTML = "";
    categories.forEach(category => {
        const card = document.createElement("div");
        card.className = "category-card";
        card.onclick = () => globalThis.location.href = `products.html?category=${category.id}`;
        card.innerHTML = `
            <img src="${category.image || 'assets/default.jpg'}" alt="${category.name}">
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

    if (cart.length === 0) {
        alert("Your cart is empty.");
        return;
    }

    if (!user) {
        alert("Please login to checkout.");
        showLogin();
        return;
    }

    // Show checkout modal
    document.getElementById("checkoutModal").style.display = "flex";
}

function closeCheckout() {
    document.getElementById("checkoutModal").style.display = "none";
}

function handleCheckout(event) {
    event.preventDefault();

    const orderTypeEl = document.querySelector('input[name="orderType"]:checked');
    const streetEl = document.getElementById("street");
    const cityEl = document.getElementById("city");
    const postalCodeEl = document.getElementById("postalCode");
    const paymentMethodEl = document.getElementById("paymentMethod");
    const contactPhoneEl = document.getElementById("contactPhone");

    // Debug logs for element references
    console.log('orderTypeEl:', orderTypeEl);
    console.log('streetEl:', streetEl);
    console.log('cityEl:', cityEl);
    console.log('postalCodeEl:', postalCodeEl);
    console.log('paymentMethodEl:', paymentMethodEl);
    console.log('contactPhoneEl:', contactPhoneEl);

    if (!orderTypeEl || !streetEl || !cityEl || !postalCodeEl || !paymentMethodEl || !contactPhoneEl) {
        console.error('One or more required form elements are missing from the DOM');
        return;
    }

    const orderType = orderTypeEl.value;
    const street = streetEl.value;
    const city = cityEl.value;
    const postalCode = postalCodeEl.value;
    const paymentMethod = paymentMethodEl.value;
    const contactPhone = contactPhoneEl.value;

    const cart = JSON.parse(localStorage.getItem("cart")) || [];

    const items = cart.map(item => ({ id: item.id, quantity: item.quantity }));

    fetch(`${API_BASE}/api/orders`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        credentials: 'include',
        body: JSON.stringify({ order_type: orderType, street, city, postal_code: postalCode, payment_method: paymentMethod, contact_phone: contactPhone, items })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            alert("Order placed successfully!");
            localStorage.removeItem("cart");
            updateCartDisplay();
            closeCheckout();
        } else {
            showErrorMessage("checkoutMessage", data.message);
        }
    })
    .catch(err => {
        console.error(err);
        showErrorMessage("checkoutMessage", "Checkout failed.");
    });
}

/* login modal */
const ADMIN_REDIRECT_URL = "admin.html";

function showLogin() {
    console.log("showLogin called");
    const modal = document.getElementById("loginModal");
    const form = document.getElementById("loginForm");
    console.log("loginModal element:", modal);
    console.log("loginForm element:", form);
    if (modal) {
        modal.style.display = '';
        modal.classList.add('open');
        console.log("Modal class 'open' added");
    } else {
        console.error("loginModal not found");
    }
    if (form) {
        form.reset();
        console.log("Form reset");
    } else {
        console.error("loginForm not found");
    }
}

function closeLogin() {
    document.getElementById("loginModal").style.display = "none";
}

function handleLogin(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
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
                globalThis.location.hash = redirect;
                return;
            }
            // Redirect admin to admin panel
            if (data.user.role === 'admin') {
                globalThis.location.href = ADMIN_REDIRECT_URL;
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
    const dropdownMenu = document.getElementById("dropdownMenu");
    const user = JSON.parse(localStorage.getItem("loggedUser"));

    if (user) {
        loginBtn.innerHTML = `<i class="fas fa-user"></i><span class="desktop-only">${user.name}</span><i class="fas fa-chevron-down" style="margin-left: 4px;"></i>`;
        loginBtn.onclick = toggleDropdown;
        if (dropdownMenu) dropdownMenu.style.display = "none"; // Ensure hidden initially
    } else {
        loginBtn.innerHTML = `<i class="fas fa-user"></i><span class="desktop-only">Login</span>`;
        loginBtn.onclick = showLogin;
        if (dropdownMenu) dropdownMenu.style.display = "none";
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
        globalThis.location.href = "my-account.html";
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
    fetch(`${API_BASE}/api/logout`, {
        method: "POST",
        credentials: 'include'
    }).then(() => {
        localStorage.removeItem("loggedUser");
        globalThis.location.href = "index.html";
    }).catch(error => {
        console.error('Logout failed:', error);
        // Optionally, still redirect or show error
        globalThis.location.href = "index.html";
    });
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

    const user = JSON.parse(localStorage.getItem("loggedUser"));
    const token = localStorage.getItem("token");
    console.log('submitContactForm called');
    console.log('User logged in:', user ? 'yes' : 'no');
    console.log('Token in localStorage:', token ? 'present' : 'not present');
    if (!user) {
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
    console.log('Sending data:', data);

    fetch(`${API_BASE}/api/messages`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        credentials: 'include',
        body: JSON.stringify(data)
    })
    .then(res => {
        console.log('Response status:', res.status);
        return res.json();
    })
    .then(result => {
        console.log('Response result:', result);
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
