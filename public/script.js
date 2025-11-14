// script.js - handles UI, cart and Stripe Checkout flow

// ----- CONFIG -----
// Replace with your Stripe publishable key (pk_test_...)
const STRIPE_PUBLISHABLE_KEY = "pk_test_51ST0o1GY3yK2FxvT5BNPJX3t7V8SCzwgC6e9BRzp223qEaMvwcnX91lHnaCqgpqFrNIejHcFuGlgC8Ax6u5Aqdwc00firaX4GP";

// Server base (where server.js runs)
const SERVER_BASE = ""; // empty string since we serve static from same server (http://localhost:4242)

// ----- PRODUCTS (12 items) -----
// prices are in rupees (not paise); server will convert to paise
const products = [
  { id: 'p1', name: 'Classic Tee', price: 60, img: 'https://via.placeholder.com/640x480?text=Classic+Tee' },
  { id: 'p2', name: 'Winter Hoodie', price: 899, img: 'https://via.placeholder.com/640x480?text=Winter+Hoodie' },
  { id: 'p3', name: 'Stylish Jacket', price: 1499, img: 'https://via.placeholder.com/640x480?text=Stylish+Jacket' },
  { id: 'p4', name: 'Denim Jeans', price: 1199, img: 'https://via.placeholder.com/640x480?text=Denim+Jeans' },
  { id: 'p5', name: 'Ethnic Kurta', price: 999, img: 'https://via.placeholder.com/640x480?text=Ethnic+Kurta' },
  { id: 'p6', name: 'Formal Shirt', price: 799, img: 'https://via.placeholder.com/640x480?text=Formal+Shirt' },
  { id: 'p7', name: 'Luxury Watch', price: 1299, img: 'https://via.placeholder.com/640x480?text=Luxury+Watch' },
  { id: 'p8', name: 'Cool Shades', price: 699, img: 'https://via.placeholder.com/640x480?text=Cool+Shades' },
  { id: 'p9', name: 'Leather Bracelet', price: 499, img: 'https://via.placeholder.com/640x480?text=Leather+Bracelet' },
  { id: 'p10', name: 'Travel Bag', price: 1499, img: 'https://via.placeholder.com/640x480?text=Travel+Bag' },
  { id: 'p11', name: 'Stylish Cap', price: 299, img: 'https://via.placeholder.com/640x480?text=Stylish+Cap' },
  { id: 'p12', name: 'Designer Belt', price: 699, img: 'https://via.placeholder.com/640x480?text=Designer+Belt' }
];

const clothes = products.slice(0,6);
const accessories = products.slice(6);

// Cart stored in localStorage as 'cp_cart'
let cart = JSON.parse(localStorage.getItem('cp_cart') || '[]');

function saveCart() {
  localStorage.setItem('cp_cart', JSON.stringify(cart));
  updateCartCount();
}

// Render product grids
function renderGrids() {
  const gridClothes = document.getElementById('gridClothes');
  const gridAccessories = document.getElementById('gridAccessories');

  clothes.forEach(p => gridClothes.insertAdjacentHTML('beforeend', productCard(p)));
  accessories.forEach(p => gridAccessories.insertAdjacentHTML('beforeend', productCard(p)));
}

function productCard(p) {
  return `
    <div class="product">
      <img src="${p.img}" alt="${p.name}">
      <h3>${p.name}</h3>
      <p class="price">₹${p.price}</p>
      <div class="buttons">
        <button class="btn btn-light" onclick="addToCart('${p.id}')">Add to Cart</button>
        <button class="btn btn-primary" onclick="buyNow('${p.id}')">Buy Now</button>
      </div>
    </div>
  `;
}

// Cart functions
function addToCart(id) {
  const prod = products.find(p => p.id === id);
  if (!prod) return;
  const existing = cart.find(c => c.id === id);
  if (existing) existing.quantity++;
  else cart.push({ id: prod.id, name: prod.name, price: prod.price, quantity: 1 });
  saveCart();
  alert(`${prod.name} added to cart`);
}

function buyNow(id) {
  cart = [];
  const prod = products.find(p => p.id === id);
  cart.push({ id: prod.id, name: prod.name, price: prod.price, quantity: 1 });
  saveCart();
  openCart();
  checkout();
}

function updateCartCount() {
  const count = cart.reduce((s, i) => s + i.quantity, 0);
  const el = document.getElementById('cartCount');
  if (el) el.textContent = count;
}

function openCart() {
  renderCart();
  document.getElementById('cartModal').classList.remove('hidden');
}

function closeCart() {
  document.getElementById('cartModal').classList.add('hidden');
}

function renderCart() {
  const container = document.getElementById('cartItems');
  container.innerHTML = '';
  if (!cart || cart.length === 0) {
    container.innerHTML = '<p>Your cart is empty.</p>';
    document.getElementById('cartTotal').textContent = '0';
    return;
  }
  let total = 0;
  cart.forEach(item => {
    const line = document.createElement('div');
    line.className = 'cart-line';
    const subtotal = (item.price * item.quantity);
    line.innerHTML = `
      <div>
        <strong>${item.name}</strong><br>
        <small>₹${item.price} × ${item.quantity}</small>
      </div>
      <div style="text-align:right;">
        <div>₹${subtotal}</div>
        <div class="cart-actions" style="margin-top:6px;">
          <button onclick="changeQty('${item.id}', -1)">-</button>
          <button onclick="changeQty('${item.id}', 1)">+</button>
          <button onclick="removeItem('${item.id}')">Remove</button>
        </div>
      </div>
    `;
    container.appendChild(line);
    total += subtotal;
  });
  document.getElementById('cartTotal').textContent = total;
}

// change quantity
function changeQty(id, delta) {
  const item = cart.find(c => c.id === id);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) cart = cart.filter(c => c.id !== id);
  saveCart();
  renderCart();
}

// remove item
function removeItem(id) {
  cart = cart.filter(c => c.id !== id);
  saveCart();
  renderCart();
}

// checkout with Stripe Checkout
async function checkout() {
  if (!cart || cart.length === 0) {
    alert('Cart is empty');
    return;
  }

  // Prepare items array for server (price in rupees)
  const itemsForServer = cart.map(i => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity }));

  try {
    // call server to create a Checkout session
    const resp = await fetch('/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: itemsForServer, currency: 'inr' })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Failed to create session');

    // redirect to Stripe Checkout URL returned by server
    if (data.url) {
      // clear cart on redirect (optional)
      // localStorage.removeItem('cp_cart');
      window.location.href = data.url;
    } else if (data.id) {
      // fallback: use Stripe redirectToCheckout with sessionId (older flow)
      const stripe = Stripe(STRIPE_PUBLISHABLE_KEY);
      await stripe.redirectToCheckout({ sessionId: data.id });
    } else {
      throw new Error('Invalid server response');
    }
  } catch (err) {
    console.error('Checkout error', err);
    alert('Checkout error: ' + err.message);
  }
}

// user session & auth-like behavior (localStorage)
function logout() {
  localStorage.removeItem('cp_user');
  window.location.href = 'register.html';
}

function ensureUser() {
  const userRaw = localStorage.getItem('cp_user');
  if (!userRaw) {
    // leave as guest but encourage login
    const userNameEls = document.querySelectorAll('#userName');
    userNameEls.forEach(e => e.textContent = 'Guest');
    return;
  }
  const user = JSON.parse(userRaw);
  const nameEl = document.getElementById('userName');
  if (nameEl) nameEl.textContent = user.name || user.email || 'User';
}

// ----- startup -----
document.addEventListener('DOMContentLoaded', () => {
  renderGrids();
  updateCartCount();
  ensureUser();

  // attach checkout button
  const checkoutBtn = document.getElementById('checkoutBtn');
  if (checkoutBtn) checkoutBtn.addEventListener('click', checkout);

  // load Stripe.js only when checkout is used (optional)
  if (typeof STRIPE_PUBLISHABLE_KEY === 'string' && STRIPE_PUBLISHABLE_KEY.startsWith('pk_')) {
    const s = document.createElement('script');
    s.src = "https://js.stripe.com/v3/";
    document.head.appendChild(s);
  } else {
    console.warn('Stripe publishable key not set in script.js — replace STRIPE_PUBLISHABLE_KEY with your pk_test_... key.');
  }
});
