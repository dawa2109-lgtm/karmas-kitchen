const STORAGE_KEY = 'karmas-kitchen-pos-v1';
const starter = {
  categories: ['All items', 'Starters', 'Main course', 'Drinks'],
  items: [
    { id: 'm1', name: 'Crispy corn', category: 'Starters', price: 180 },
    { id: 'm2', name: 'Paneer tikka', category: 'Starters', price: 260 },
    { id: 'm3', name: 'Veg spring rolls', category: 'Starters', price: 190 },
    { id: 'm4', name: 'Dal makhani', category: 'Main course', price: 280 },
    { id: 'm5', name: 'Paneer butter masala', category: 'Main course', price: 320 },
    { id: 'm6', name: 'Jeera rice', category: 'Main course', price: 180 },
    { id: 'm7', name: 'Masala chai', category: 'Drinks', price: 60 },
    { id: 'm8', name: 'Fresh lime soda', category: 'Drinks', price: 90 }
  ], currency: 'INR', taxRate: 0, nextOrder: 1
};

let data;
try { data = { ...starter, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }; }
catch { data = structuredClone(starter); }
if (!Array.isArray(data.categories) || !Array.isArray(data.items)) data = structuredClone(starter);
let activeCategory = 'All items';
let cart = new Map();
let toastTimer;
const $ = (selector) => document.querySelector(selector);
const money = (amount) => `${currencySymbol()}${Number(amount || 0).toFixed(2)}`;
const currencySymbol = () => ({ INR: '₹', USD: '$', EUR: '€', GBP: '£', CAD: '$', AUD: '$' }[data.currency] || `${data.currency} `);
const safe = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const persist = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

function renderCategories() {
  const categories = ['All items', ...data.categories.filter((c) => c !== 'All items')];
  $('#categories').innerHTML = categories.map((name) => `<button class="category-chip ${activeCategory === name ? 'active' : ''}" data-category="${safe(name)}">${safe(name)}<span>${name === 'All items' ? data.items.length : data.items.filter((item) => item.category === name).length}</span></button>`).join('');
  $('#categories').querySelectorAll('[data-category]').forEach((button) => button.addEventListener('click', () => { activeCategory = button.dataset.category; renderCategories(); renderMenu(); }));
}
function renderMenu() {
  const query = $('#search').value.trim().toLowerCase();
  const items = data.items.filter((item) => (activeCategory === 'All items' || item.category === activeCategory) && (!query || `${item.name} ${item.category}`.toLowerCase().includes(query)));
  $('#menu-grid').innerHTML = items.map((item) => `<article class="menu-card"><button class="item-add" data-add="${safe(item.id)}" aria-label="Add ${safe(item.name)} to order"><span class="item-icon">${iconFor(item.category)}</span><span class="item-category">${safe(item.category)}</span><strong>${safe(item.name)}</strong><span class="item-price">${money(item.price)}</span></button><button class="edit-item" data-edit="${safe(item.id)}" title="Edit ${safe(item.name)}" aria-label="Edit ${safe(item.name)}">···</button></article>`).join('');
  $('#menu-empty').hidden = items.length > 0;
  $('#menu-grid').querySelectorAll('[data-add]').forEach((button) => button.addEventListener('click', () => addToCart(button.dataset.add)));
  $('#menu-grid').querySelectorAll('[data-edit]').forEach((button) => button.addEventListener('click', () => openItemDialog(button.dataset.edit)));
}
function iconFor(category) { return ({ Starters: '✦', 'Main course': '◉', Drinks: '◌', Desserts: '❋' }[category] || '✧'); }
function addToCart(id) {
  const item = data.items.find((entry) => entry.id === id);
  if (!item) return;
  const current = cart.get(id);
  cart.set(id, { id, name: item.name, price: Number(item.price), category: item.category, qty: (current?.qty || 0) + 1 });
  renderCart();
}
function renderCart() {
  const lines = [...cart.values()];
  $('#cart-empty').hidden = lines.length > 0;
  $('#cart-list').innerHTML = lines.map((line) => `<div class="cart-item"><div class="cart-item-info"><strong>${safe(line.name)}</strong><small>${money(line.price)} each</small><div class="quantity"><button data-qty="${safe(line.id)}" data-change="-1" aria-label="Decrease ${safe(line.name)}">−</button><span>${line.qty}</span><button data-qty="${safe(line.id)}" data-change="1" aria-label="Increase ${safe(line.name)}">＋</button></div></div><strong class="line-total">${money(line.price * line.qty)}</strong></div>`).join('');
  $('#cart-list').querySelectorAll('[data-qty]').forEach((button) => button.addEventListener('click', () => {
    const line = cart.get(button.dataset.qty);
    line.qty += Number(button.dataset.change);
    if (line.qty <= 0) cart.delete(button.dataset.qty);
    renderCart();
  }));
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const tax = subtotal * Math.max(0, Number(data.taxRate) || 0) / 100;
  $('#item-count').textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
  $('#subtotal').textContent = money(subtotal);
  $('#tax-total').textContent = money(tax);
  $('#total').textContent = money(subtotal + tax);
  $('#print-bill').disabled = count === 0;
}
function openItemDialog(id = '') {
  const item = data.items.find((entry) => entry.id === id);
  $('#item-dialog-title').textContent = item ? 'Edit menu item' : 'Add menu item';
  $('#item-id').value = item?.id || '';
  $('#item-name').value = item?.name || '';
  $('#item-price').value = item?.price ?? '';
  $('#item-category').innerHTML = data.categories.filter((c) => c !== 'All items').map((category) => `<option value="${safe(category)}">${safe(category)}</option>`).join('');
  $('#item-category').value = item?.category || data.categories.find((c) => c !== 'All items') || '';
  $('#delete-item').hidden = !item;
  $('#item-dialog').showModal();
}
function showToast(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 2800);
}
function csvRows(text) {
  const rows = []; let row = []; let field = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { field += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(field.trim()); field = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) { if (char === '\r' && text[i + 1] === '\n') i++; row.push(field.trim()); if (row.some(Boolean)) rows.push(row); row = []; field = ''; }
    else field += char;
  }
  row.push(field.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
function importCsv(text) {
  const rows = csvRows(text);
  if (rows.length < 2) throw new Error('CSV needs a header row and at least one menu item.');
  const headers = rows[0].map((header) => header.toLowerCase().replace(/\s+/g, ''));
  const categoryIndex = headers.indexOf('category');
  const nameIndex = headers.findIndex((header) => ['name', 'item', 'itemname'].includes(header));
  const priceIndex = headers.indexOf('price');
  if ([categoryIndex, nameIndex, priceIndex].includes(-1)) throw new Error('CSV columns required: category, name, price.');
  let imported = 0;
  rows.slice(1).forEach((row) => {
    const category = row[categoryIndex]?.trim(); const name = row[nameIndex]?.trim(); const price = Number(row[priceIndex]);
    if (!category || !name || !Number.isFinite(price) || price < 0) return;
    if (!data.categories.includes(category)) data.categories.push(category);
    const existing = data.items.find((item) => item.name.toLowerCase() === name.toLowerCase() && item.category.toLowerCase() === category.toLowerCase());
    if (existing) { existing.price = price; existing.category = category; }
    else data.items.push({ id: crypto.randomUUID(), name, category, price });
    imported++;
  });
  if (!imported) throw new Error('No valid menu rows found. Check your category, name and price values.');
  persist(); renderCategories(); renderMenu(); showToast(`${imported} menu item${imported === 1 ? '' : 's'} imported.`);
}
function printReceipt() {
  const lines = [...cart.values()];
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const tax = subtotal * Math.max(0, Number(data.taxRate) || 0) / 100;
  const orderNo = String(data.nextOrder).padStart(4, '0');
  const now = new Date();
  $('#receipt').innerHTML = `<div class="receipt-content"><h1>KARMA'S KITCHEN</h1><p>RECEIPT</p><div class="receipt-rule"></div><p>Order #${orderNo}</p><p>${now.toLocaleDateString()} ${now.toLocaleTimeString()}</p><div class="receipt-rule"></div>${lines.map((line) => `<div class="receipt-line"><span>${safe(line.name)}<br>${line.qty} × ${money(line.price)}</span><strong>${money(line.qty * line.price)}</strong></div>`).join('')}<div class="receipt-rule"></div><div class="receipt-line"><span>Subtotal</span><strong>${money(subtotal)}</strong></div>${tax ? `<div class="receipt-line"><span>Tax (${Number(data.taxRate)}%)</span><strong>${money(tax)}</strong></div>` : ''}<div class="receipt-line receipt-grand"><strong>TOTAL</strong><strong>${money(subtotal + tax)}</strong></div><div class="receipt-rule"></div><p class="receipt-thanks">Thank you — please visit again!</p></div>`;
  window.print();
  data.nextOrder++;
  persist();
  cart.clear(); renderCart(); updateOrderNumber();
}
function updateOrderNumber() { $('#order-number').textContent = `Order #${String(data.nextOrder).padStart(4, '0')}`; }

$('#search').addEventListener('input', renderMenu);
$('#add-item-button').addEventListener('click', () => openItemDialog());
$('#add-category-button').addEventListener('click', () => { $('#category-name').value = ''; $('#category-dialog').showModal(); });
$('#item-dialog .close-dialog, #category-dialog .close-dialog').forEach?.(() => {});
document.querySelectorAll('.close-dialog').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
$('#item-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const id = $('#item-id').value; const item = { id: id || crypto.randomUUID(), name: $('#item-name').value.trim(), category: $('#item-category').value, price: Number($('#item-price').value) };
  if (id) data.items = data.items.map((entry) => entry.id === id ? item : entry); else data.items.push(item);
  persist(); $('#item-dialog').close(); renderCategories(); renderMenu(); showToast(id ? 'Menu item updated.' : 'Menu item added.');
});
$('#delete-item').addEventListener('click', () => {
  const id = $('#item-id').value; data.items = data.items.filter((item) => item.id !== id); cart.delete(id); persist(); $('#item-dialog').close(); renderCategories(); renderMenu(); renderCart(); showToast('Menu item deleted.');
});
$('#category-form').addEventListener('submit', (event) => {
  event.preventDefault(); const name = $('#category-name').value.trim();
  if (name && !data.categories.some((category) => category.toLowerCase() === name.toLowerCase())) data.categories.push(name);
  activeCategory = name; persist(); $('#category-dialog').close(); renderCategories(); renderMenu(); showToast('Category added.');
});
$('#import-button').addEventListener('click', () => $('#csv-file').click());
$('#csv-file').addEventListener('change', async (event) => {
  const file = event.target.files[0]; if (!file) return;
  try { importCsv(await file.text()); } catch (error) { showToast(error.message); }
  event.target.value = '';
});
$('#clear-cart').addEventListener('click', () => { cart.clear(); renderCart(); });
$('#print-bill').addEventListener('click', printReceipt);
$('#currency').value = data.currency || 'INR';
$('#currency').addEventListener('change', () => { data.currency = $('#currency').value.trim().toUpperCase().slice(0, 3) || 'INR'; $('#currency').value = data.currency; persist(); renderMenu(); renderCart(); });
$('#tax-rate').value = data.taxRate ?? 0;
$('#tax-rate').addEventListener('input', () => { data.taxRate = Math.min(100, Math.max(0, Number($('#tax-rate').value) || 0)); persist(); renderCart(); });
function tick() { $('#clock').textContent = new Date().toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }); }
tick(); setInterval(tick, 30000); renderCategories(); renderMenu(); renderCart(); updateOrderNumber();
