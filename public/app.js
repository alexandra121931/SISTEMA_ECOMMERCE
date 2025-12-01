function sendEvent(type, payload = {}) {
  fetch('/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, ...payload })
  });
}

sendEvent('page_view', { page: location.pathname });

const cart = [];
const wishes = new Set();

document.querySelectorAll('.add-to-cart').forEach(btn => {
  btn.addEventListener('click', () => {
    const productEl = btn.closest('.product');
    const item = {
      id: productEl.dataset.id,
      name: productEl.dataset.name,
      price: parseFloat(productEl.dataset.price)
    };
    cart.push(item);
    renderCart();
    sendEvent('add_to_cart', { productId: item.id, price: item.price });
    showToast(`${item.name} agregado al carrito`);
    updateCartCount();
  });
});

function renderCart() {
  const ul = document.getElementById('cart');
  if (!ul) return;
  ul.innerHTML = '';
  cart.forEach((item, idx) => {
    const li = document.createElement('li');
    li.textContent = `${item.name} - $${item.price.toFixed(2)}`;
    const remove = document.createElement('button');
    remove.textContent = 'Quitar';
    remove.addEventListener('click', () => {
      cart.splice(idx, 1);
      renderCart();
      sendEvent('remove_from_cart', { productId: item.id });
      updateCartCount();
    });
    li.appendChild(remove);
    ul.appendChild(li);
  });
}

const startBtn = document.getElementById('start-checkout');
const completeBtn = document.getElementById('complete-checkout');

if (startBtn) {
  startBtn.addEventListener('click', () => {
    sendEvent('checkout_start', { cartSize: cart.length });
    showToast('Proceso de compra iniciado');
  });
}

if (completeBtn) {
  completeBtn.addEventListener('click', () => {
    if (cart.length === 0) {
      showToast('El carrito está vacío');
      return;
    }
    sendEvent('checkout_complete', { cartSize: cart.length });
    showToast('Compra completada');
  });
}

document.querySelectorAll('.wish.btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.wish;
    if (wishes.has(id)) {
      wishes.delete(id);
      btn.classList.remove('active');
      sendEvent('wishlist_toggle', { productId: id, active: false });
      showToast('Quitado de favoritos');
    } else {
      wishes.add(id);
      btn.classList.add('active');
      sendEvent('wishlist_toggle', { productId: id, active: true });
      showToast('Añadido a favoritos');
    }
  });
});

function updateCartCount() {
  const el = document.getElementById('cart-count');
  if (el) el.textContent = String(cart.length);
}

let toastTimer;
function showToast(message) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); }, 2000);
}