document.addEventListener("DOMContentLoaded", function () {
    const user = JSON.parse(localStorage.getItem("loggedUser"));
    if (!user) {
        globalThis.location.href = "index.html";
        return;
    }
    updateLoginUI();
    loadProfile();
    loadOrders();

    // Add event listeners for sidebar menu
    const menuItems = document.querySelectorAll(".account-menu li");
    menuItems.forEach(item => {
        item.addEventListener("click", function() {
            const sectionId = this.dataset.section;
            showSection(sectionId);
        });
    });

    // Update cart badge on load
    updateCartBadge();
});

function showSection(sectionId) {
    const sections = document.querySelectorAll(".account-section");
    sections.forEach(sec => {
        sec.classList.remove("active");
    });
    document.getElementById(sectionId).classList.add("active");

    const menuItems = document.querySelectorAll(".account-menu li");
    menuItems.forEach(item => {
        item.classList.remove("active");
    });
    document.querySelector(`[data-section="${sectionId}"]`).classList.add("active");
}

function showService(serviceId) {
    const services = document.querySelectorAll(".service-section");
    services.forEach(sec => {
        sec.classList.remove("active");
    });
    document.getElementById(serviceId).classList.add("active");
    
    // Update tab buttons
    const tabs = document.querySelectorAll(".service-tab");
    tabs.forEach(tab => {
        tab.classList.remove("active");
        // Check if this tab's onclick contains the serviceId
        if (tab.getAttribute("onclick")?.includes(`'${serviceId}'`)) {
            tab.classList.add("active");
        }
    });
}

function loadProfile() {
    const token = localStorage.getItem("token");
    fetch(`${API_BASE}/api/customers/me`, {
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            // Populate form
            document.getElementById("profileName").value = data.customer.name;
            document.getElementById("profileEmail").value = data.customer.email;
            document.getElementById("profilePhone").value = data.customer.phone;
            // Populate view
            document.getElementById("viewName").textContent = data.customer.name;
            document.getElementById("viewEmail").textContent = data.customer.email;
            document.getElementById("viewPhone").textContent = data.customer.phone;
            // Start in view mode
            switchToViewMode();
        } else {
            alert(data.message);
        }
    })
    .catch(err => {
        console.error(err);
        alert("Failed to load profile");
    });
}

function updateProfile(event) {
    event.preventDefault();
    const submitBtn = event.target.querySelector('button[type="submit"]');
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;

    const token = localStorage.getItem("token");
    const data = {
        name: document.getElementById("profileName").value,
        email: document.getElementById("profileEmail").value,
        phone: document.getElementById("profilePhone").value
    };
    fetch(`${API_BASE}/api/customers/me`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(data)
    })
    .then(res => res.json())
    .then(result => {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        if (result.success) {
            showSuccessMessage("profileMessage", result.message);
            // Update localStorage
            const user = JSON.parse(localStorage.getItem("loggedUser"));
            user.name = data.name;
            user.email = data.email;
            localStorage.setItem("loggedUser", JSON.stringify(user));
            // Update view
            document.getElementById("viewName").textContent = data.name;
            document.getElementById("viewEmail").textContent = data.email;
            document.getElementById("viewPhone").textContent = data.phone;
            // Switch to view mode
            switchToViewMode();
        } else {
            showErrorMessage("profileMessage", result.message);
        }
    })
    .catch(err => {
        console.error(err);
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        showErrorMessage("profileMessage", "Failed to update profile");
    });
}

function switchToEditMode() {
    document.getElementById("profileView").style.display = "none";
    document.getElementById("profileForm").style.display = "block";
}

function switchToViewMode() {
    document.getElementById("profileView").style.display = "block";
    document.getElementById("profileForm").style.display = "none";
}

function handleMyAccountClick() {
    const user = JSON.parse(localStorage.getItem("loggedUser"));
    if (user) {
        globalThis.location.href = "my-account.html";
    } else {
        // Since this is my-account page, redirect to index if not logged in
        globalThis.location.href = "index.html";
    }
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

function loadOrders() {
    const token = localStorage.getItem("token");
    fetch(`${API_BASE}/api/orders/me`, {
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            displayOrders(data.orders);
        } else {
            alert(data.message);
        }
    })
    .catch(err => {
        console.error(err);
        alert("Failed to load orders");
    });
}

function displayOrders(orders) {
    const container = document.getElementById("ordersList");
    container.innerHTML = "";
    if (orders.length === 0) {
        container.innerHTML = "<p>No orders found.</p>";
        return;
    }
    orders.forEach(order => {
        const orderDiv = document.createElement("div");
        orderDiv.className = "order-card";
        let itemsHtml = "";
        let total = 0;
        order.items.forEach(item => {
            itemsHtml += `<p>${item.name} x${item.quantity} - Rs. ${item.price * item.quantity}</p>`;
            total += item.price * item.quantity;
        });
        orderDiv.innerHTML = `
            <h3>Order #${order.id}</h3>
            <p>Date: ${new Date(order.date).toLocaleDateString()}</p>
            <p>Status: ${order.status}</p>
            <p>Type: ${order.order_type}</p>
            <p>Address: ${order.address}</p>
            <div class="order-items">
                ${itemsHtml}
                <p><strong>Total: Rs. ${total}</strong></p>
            </div>
            ${order.status == 'ready' ? `<button class="btn btn-danger" onclick="cancelOrder(${order.id})">Cancel Order</button>` : ''}
        `;
        container.appendChild(orderDiv);
    });
}

function cancelOrder(id) {
    if (!confirm("Are you sure you want to cancel this order?")) return;
    const token = localStorage.getItem("token");
    fetch(`${API_BASE}/api/orders/${id}/cancel`, {
        method: "DELETE",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    .then(res => res.json())
    .then(result => {
        alert(result.message);
        if (result.success) {
            loadOrders(); // Reload
        }
    })
    .catch(err => {
        console.error(err);
        alert("Failed to cancel order");
    });
}

function updateLoginUI() {
    const loginBtn = document.getElementById("loginBtn");
    const dropdownMenu = document.getElementById("dropdownMenu");
    const user = JSON.parse(localStorage.getItem("loggedUser"));

    loginBtn.innerHTML = `<i class="fas fa-user"></i><span class="desktop-only">${user.name}</span><i class="fas fa-chevron-down" style="margin-left: 4px;"></i>`;
    loginBtn.onclick = toggleDropdown;
    dropdownMenu.style.display = "none"; // Ensure hidden initially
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
    // Already on my-account page, no action needed
    console.log("Already on My Account page");
}

function updateCartBadge() {
    const cart = JSON.parse(localStorage.getItem('cart') || '[]');
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const badge = document.getElementById('cartBadge');
    if (badge) {
        badge.textContent = totalItems;
        badge.style.display = totalItems > 0 ? 'flex' : 'none';
    }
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
    globalThis.location.href = "index.html";
}
