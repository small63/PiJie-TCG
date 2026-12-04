const CDN = "https://" + "www" + ".gstatic" + ".com" + "/firebasejs/13.4.0/";
const { initializeApp } = await import(CDN + "firebase-app.js");
const { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } = await import(CDN + "firebase-auth.js");
const { getFirestore, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, setDoc, serverTimestamp, query, orderBy } = await import(CDN + "firebase-firestore.js");

const firebaseConfig = {
    apiKey: "AIzaSyBTahFQZxeCKbIdKTvicObukMRDkbGXTGk",
    authDomain: "pjpro-a3727" + ".firebaseapp" + ".com",
    projectId: "pjpro-a3727",
    storageBucket: "pjpro-a3727.firebasestorage.app",
    messagingSenderId: "706390086062",
    appId: "1:706390086062:web:37010cfce3f5ee52f7783f",
    measurementId: "G-LRP6EJFTFM"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const productsCol = collection(db, "products");
const bannersCol = collection(db, "banners");
const ordersCol = collection(db, "orders");
const settingsDoc = doc(db, "settings", "payment");
const marqueeDoc = doc(db, "settings", "marquee");

let products = [], banners = [], orders = [], cart = [];
let currentBannerIdx = 0, bannerTimer = null, currentMainCategory = 'All', currentCategory = 'All', isAdmin = false, currentPage = 1;
const itemsPerPage = 12;
let currentCurrency = { code: 'TWD', rate: 1, symbol: 'NT$' };
let paymentConfig = { enableCard: true, cardUrl: "", enableEpay: false, epayUrl: "", enableBank: true, bankInfo: "請聯繫官方客服取得匯款帳號", lineId: "" };
const categoriesCol = collection(db, "categories");
let categories = [];
onAuthStateChanged(auth, (user) => {
    isAdmin = !!user;
    const isAdminPage = !!document.getElementById('adminLoginScreen');

    if (isAdminPage) {
        // 獨立後台頁面 (admin.html)：未登入顯示登入框，已登入顯示管理面板
        document.getElementById('adminLoginScreen').classList.toggle('hidden', isAdmin);
        document.getElementById('adminPanel')?.classList.toggle('hidden', !isAdmin);
        document.getElementById('adminLogoutBtn')?.classList.toggle('hidden', !isAdmin);
    } else {
        // 前台頁面 (index.html)：永遠保持純淨前台模式，不顯示管理編輯框
        isAdmin = false;
    }
    renderProducts();
});
onSnapshot(query(productsCol, orderBy("createdAt", "desc")), (snap) => {
    const loader = document.getElementById('loadingIndicator');
    if (loader) loader.classList.add('hidden');
    products = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderCategories(); renderProducts();
});
onSnapshot(query(bannersCol, orderBy("createdAt", "desc")), (snap) => {
    banners = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderBanners(); renderAdminBanners();
});

onSnapshot(settingsDoc, (snap) => {
    if (snap.exists()) {
        paymentConfig = { ...paymentConfig, ...snap.data() };
        const setVal = (id, val, isCheck = false) => { const el = document.getElementById(id); if (el) isCheck ? (el.checked = !!val) : (el.value = val || ""); };
        setVal('enableCard', paymentConfig.enableCard, true); setVal('cardUrlInput', paymentConfig.cardUrl);
        setVal('enableEpay', paymentConfig.enableEpay, true); setVal('epayUrlInput', paymentConfig.epayUrl);
        setVal('enableBank', paymentConfig.enableBank, true); setVal('bankInfoInput', paymentConfig.bankInfo);
        setVal('lineIdInput', paymentConfig.lineId);
    }
    renderPaymentOptions();
});

onSnapshot(marqueeDoc, (snap) => {
    if (snap.exists()) {
        const d = snap.data(), show = d.enabled !== false;
        document.getElementById('marqueeBar')?.classList.toggle('hidden', !show);
        const txt = document.getElementById('marqueeTextDisplay'); if (txt && d.text) txt.textContent = d.text;
        const chk = document.getElementById('enableMarquee'); if (chk) chk.checked = show;
        const inp = document.getElementById('marqueeTextInput'); if (inp) inp.value = d.text || "";
    }
});

onSnapshot(query(categoriesCol, orderBy("createdAt", "asc")), (snap) => {
    categories = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAdminCategories();
    renderCategories();
});

onSnapshot(query(ordersCol, orderBy("createdAt", "desc")), (snap) => {
    orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAdminOrders();
});

window.handleAuthClick = () => isAdmin ? signOut(auth) : document.getElementById('loginModal')?.classList.remove('hidden');
window.closeLoginModal = () => document.getElementById('loginModal')?.classList.add('hidden');
window.submitLogin = async (e) => {
    e.preventDefault();
    try {
        await signInWithEmailAndPassword(auth, document.getElementById('adminEmail').value, document.getElementById('adminPassword').value);
        closeLoginModal();
        e.target.reset();
    } catch (err) { alert("登入失敗：" + err.message); }
};
function renderBanners() {
    const container = document.getElementById('bannerContainer');
    const dots = document.getElementById('bannerDots');
    if (!container) return;
    const fallback = { tag: "PiJie TCG 2026", title: "寶可夢卡牌原箱與單卡批發", desc: "日版、繁中版、美版即時報價", image: "logo.png" };
    const list = banners.length > 0 ? banners : [fallback];
    const len = list.length;
    if (currentBannerIdx >= len) currentBannerIdx = 0;

    const prevIdx = (currentBannerIdx - 1 + len) % len;
    const nextIdx = (currentBannerIdx + 1) % len;
    const buildCard = (item, role, clickFn) => `
        <div ${clickFn ? `onclick="${clickFn}"` : ''} class="carousel-card ${role}">
            <img src="${item.image}" alt="${item.title}" class="carousel-main-img">
            <div class="absolute inset-0 z-10 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent"></div>
            <div class="absolute bottom-4 left-5 right-5 z-20 text-white">
                <span class="inline-block bg-amber-500 text-slate-950 text-[11px] font-extrabold px-2.5 py-0.5 rounded mb-1">${item.tag}</span>
                <h2 class="text-base md:text-xl font-extrabold leading-snug line-clamp-1">${item.title}</h2>
                <p class="text-slate-300 text-xs line-clamp-1 mt-0.5">${item.desc}</p>
            </div>
        </div>`;

    container.innerHTML = `<div class="carousel-track">
        ${len > 1 ? buildCard(list[prevIdx], 'side', 'prevBanner()') : ''}
        ${buildCard(list[currentBannerIdx], 'center', '')}
        ${len > 1 ? buildCard(list[nextIdx], 'side', 'nextBanner()') : ''}
    </div>`;

    if (dots) dots.innerHTML = list.map((_, i) => `<button onclick="goBanner(${i})" class="h-2 rounded-full transition ${i === currentBannerIdx ? 'bg-amber-400 w-6' : 'bg-white/60 w-2'}"></button>`).join('');
    clearInterval(bannerTimer);
    if (len > 1) bannerTimer = setInterval(() => window.nextBanner(), 5000);
}

window.nextBanner = () => { const len = banners.length || 1; currentBannerIdx = (currentBannerIdx + 1) % len; renderBanners(); };
window.prevBanner = () => { const len = banners.length || 1; currentBannerIdx = (currentBannerIdx - 1 + len) % len; renderBanners(); };
window.goBanner = (i) => { currentBannerIdx = i; renderBanners(); };

window.changeCurrency = () => {
    const sel = document.getElementById('currencySelector');
    const opt = sel.options[sel.selectedIndex];
    currentCurrency = { code: opt.value, rate: parseFloat(opt.dataset.rate), symbol: opt.dataset.symbol };
    renderProducts(); renderCart();
};

window.handleFilterChange = () => { currentPage = 1; renderProducts(); };
window.selectCategory = (cat) => { currentCategory = cat; currentPage = 1; renderCategories(); renderProducts(); };

function renderAdminBanners() {
    const el = document.getElementById('adminBannerList');
    if (el) el.innerHTML = banners.map(b => `<div class="bg-white p-2.5 rounded-lg border border-blue-200 flex items-center justify-between gap-2"><div class="flex items-center gap-2 overflow-hidden"><img src="${b.image}" class="w-12 h-8 object-cover rounded shrink-0"><div class="truncate"><div class="text-xs font-bold text-slate-800 truncate">${b.title}</div><div class="text-[10px] text-slate-400 truncate">${b.tag}</div></div></div><button onclick="deleteBanner('${b.id}')" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-2 py-1 rounded shrink-0">刪除</button></div>`).join('');
}

window.addBanner = async (e) => {
    e.preventDefault(); const btn = document.getElementById('addBannerBtn'); btn.disabled = true; btn.textContent = "上傳中...";
    let img = "logo.png"; const f = document.getElementById('bannerImage').files.item(0); if (f) img = await compressImage(f, 900);
    try { await addDoc(bannersCol, { tag: document.getElementById('bannerTag').value, title: document.getElementById('bannerTitle').value, desc: document.getElementById('bannerDesc').value, image: img, createdAt: serverTimestamp() }); e.target.reset(); }
    catch (err) { alert("新增輪播失敗：" + err.message); } finally { btn.disabled = false; btn.textContent = "+ 新增輪播"; }
};

window.deleteBanner = async (id) => { if (confirm('確定刪除此則輪播消息？')) await deleteDoc(doc(db, "banners", id)); };

window.selectMainCategory = (mCat) => { currentMainCategory = mCat; currentCategory = 'All'; currentPage = 1; renderCategories(); renderProducts(); };

function renderCategories() {
    const mainCats = ['All', ...new Set([...categories.filter(c => (c.type || 'main') === 'main').map(c => c.name), ...products.map(p => p.mainCategory).filter(Boolean)])];
    const defaultSubs = ['原箱/盒裝', '單卡', '鑑定卡', '週邊配件'];
    const customSubs = categories.filter(c => c.type === 'sub').map(c => c.name);
    const subCats = ['All', ...new Set([...defaultSubs, ...customSubs, ...products.map(p => p.category).filter(Boolean)])];

    // 1. 前台最上方紅框：大館別導覽列（寶可夢、海賊王、家電等）
    const mainBar = document.getElementById('mainCategoryBar');
    if (mainBar) {
        mainBar.innerHTML = mainCats.map(c => {
            const active = currentMainCategory === c;
            return `<button onclick="selectMainCategory('${c}')" style="${active ? 'background:#0f172a;color:#fbbf24;border-color:#0f172a;' : 'background:#f8fafc;color:#334155;border-color:#cbd5e1;'}" class="px-4 py-2 rounded-lg text-sm font-extrabold border transition">${c === 'All' ? '🏠 全部館別' : '🏛️ ' + c}</button>`;
        }).join('');
    }

    // 2. 前台搜尋列下方：子分類標籤列（原箱/盒裝、單卡、全新家電等）
    const subTabs = document.getElementById('categoryTabs');
    if (subTabs) {
        subTabs.innerHTML = subCats.map(c => `<button onclick="selectCategory('${c}')" class="px-4 py-1.5 rounded-full text-xs font-semibold transition ${currentCategory === c ? 'bg-slate-900 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">${c === 'All' ? '全部規格' : c}</button>`).join('');
    }

    // 3. 同步更新後台「上架控制台」的兩個下拉選單
    const mainSel = document.getElementById('newMainCategory');
    if (mainSel) {
        const prev = mainSel.value;
        const mOpts = mainCats.filter(c => c !== 'All');
        mainSel.innerHTML = mOpts.length ? mOpts.map(c => `<option value="${c}">${c}</option>`).join('') : `<option value="綜合館">綜合館 (請先新增館別)</option>`;
        if (prev && mOpts.includes(prev)) mainSel.value = prev;
    }
    const subSel = document.getElementById('newCategory');
    if (subSel) {
        const prev = subSel.value;
        subSel.innerHTML = subCats.filter(c => c !== 'All').map(c => `<option value="${c}">${c}</option>`).join('');
        if (prev) subSel.value = prev;
    }
}

function getStatusBadgeClass(s) { return { 'On Sale': 'badge-onsale', 'Low Stock': 'badge-lowstock', 'Sold Out': 'badge-soldout' }[s] || 'badge-preorder'; }
function getStatusLabel(s) {
    return { 'On Sale': '現貨熱賣', 'Pre-order': '新品預購', 'Low Stock': '少量現貨', 'Sold Out': '已售完' }[s] || s;
}
function renderProducts() {
    const grid = document.getElementById('productGrid');
    const pageBar = document.getElementById('paginationBar');
    if (!grid) return;
    const keyword = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
    const statusFilter = document.getElementById('statusFilter')?.value || 'All';
    const filtered = products.filter(p =>
        (currentMainCategory === 'All' || (p.mainCategory || '綜合館') === currentMainCategory) &&
        (currentCategory === 'All' || p.category === currentCategory) &&
        (statusFilter === 'All' || p.status === statusFilter) &&
        (!keyword || p.name.toLowerCase().includes(keyword) || p.category.toLowerCase().includes(keyword) || (p.mainCategory || '').toLowerCase().includes(keyword))
    );

    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full text-center py-16 bg-white rounded-xl border border-slate-200 text-slate-400">目前尚無符合條件的卡牌商品。</div>`;
        if (pageBar) pageBar.innerHTML = ''; return;
    }

    const totalPages = Math.ceil(filtered.length / itemsPerPage);
    if (currentPage > totalPages) currentPage = totalPages;
    const pageItems = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    grid.innerHTML = pageItems.map(p => {
        const stock = p.stock ?? 0, isOut = stock <= 0 || p.status === 'Sold Out';
        const price = (p.priceTWD * currentCurrency.rate).toLocaleString(undefined, { minimumFractionDigits: currentCurrency.code === 'USD' ? 2 : 0, maximumFractionDigits: currentCurrency.code === 'USD' ? 2 : 0 });
        const imgOverlay = isAdmin ? `<label class="absolute inset-0 bg-black/65 flex flex-col items-center justify-center text-white cursor-pointer opacity-90 hover:opacity-100 transition"><span class="text-sm font-bold mb-1">📷 更換照片</span><input type="file" accept="image/*" class="hidden" onchange="updateImage('${p.id}', event)"></label>` : '';
        const titleHtml = isAdmin ? `<input type="text" value="${p.name}" onchange="updateField('${p.id}', 'name', this.value)" class="w-full font-bold text-slate-800 border-b border-amber-400 focus:outline-none mb-2 bg-amber-50/60 px-1 py-0.5 rounded">` : `<h3 class="font-bold text-slate-800 text-base mb-2 line-clamp-2 group-hover:text-amber-600 transition-colors">${p.name}</h3>`;
                const mList = [...new Set(['寶可夢', ...categories.filter(c => (c.type || 'main') === 'main').map(c => c.name), ...products.map(x => x.mainCategory).filter(Boolean)])];
        const sList = [...new Set(['原箱/盒裝', '單卡', '鑑定卡', '週邊配件', ...categories.filter(c => c.type === 'sub').map(c => c.name), ...products.map(x => x.category).filter(Boolean)])];
        const curMain = p.mainCategory || '綜合館';

        const adminControls = `<div class="space-y-2">
            <div class="flex items-center justify-between text-xs"><span class="text-slate-500">所屬館別:</span><select onchange="updateField('${p.id}', 'mainCategory', this.value)" class="border border-sky-400 rounded px-1.5 py-0.5 bg-sky-50 font-bold text-sky-900"><option value="${curMain}" selected>${curMain}</option>${mList.filter(m => m !== curMain).map(m => `<option value="${m}">${m}</option>`).join('')}</select></div>
            <div class="flex items-center justify-between text-xs"><span class="text-slate-500">子分類:</span><select onchange="updateField('${p.id}', 'category', this.value)" class="border border-indigo-400 rounded px-1.5 py-0.5 bg-indigo-50">${sList.map(s => `<option value="${s}" ${p.category === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
            <div class="flex items-center justify-between text-xs"><span class="text-slate-500">基準價(TWD):</span><input type="number" value="${p.priceTWD}" onchange="updateField('${p.id}', 'priceTWD', Number(this.value))" class="w-24 text-right font-bold border border-amber-400 rounded px-1.5 py-0.5 bg-amber-50"></div>
            <div class="flex items-center justify-between text-xs"><span class="text-slate-500">庫存數量:</span><input type="number" min="0" value="${stock}" onchange="updateField('${p.id}', 'stock', Number(this.value))" class="w-24 text-right font-bold border border-amber-400 rounded px-1.5 py-0.5 bg-amber-50"></div>
            <div class="flex items-center justify-between text-xs"><span class="text-slate-500">狀態:</span><select onchange="updateField('${p.id}', 'status', this.value)" class="border border-amber-400 rounded px-1 py-0.5 bg-amber-50"><option value="On Sale" ${p.status === 'On Sale' ? 'selected' : ''}>現貨熱賣</option><option value="Pre-order" ${p.status === 'Pre-order' ? 'selected' : ''}>新品預購</option><option value="Low Stock" ${p.status === 'Low Stock' ? 'selected' : ''}>少量現貨</option><option value="Sold Out" ${p.status === 'Sold Out' ? 'selected' : ''}>已售完</option></select></div>
            <button onclick="deleteProduct('${p.id}')" class="w-full mt-2 bg-red-100 hover:bg-red-200 text-red-700 text-xs font-bold py-1.5 rounded-lg transition">刪除商品</button>
        </div>`;
        const clientControls = `<div class="flex items-baseline justify-between mb-3.5"><span class="text-xs text-slate-400">批發單價</span><span class="text-xl font-extrabold text-slate-900">${currentCurrency.symbol} ${price}</span></div><button ${isOut ? 'disabled' : `onclick="addToCart('${p.id}')"`} class="w-full ${isOut ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white'} text-xs font-bold py-2.5 rounded-lg transition shadow-sm">${isOut ? '已售完 (庫存 0)' : '+ 加入購物車'}</button>`;

        return `<div class="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col group"><div class="relative aspect-square bg-slate-100 overflow-hidden"><img src="${p.image}" alt="${p.name}" onclick="openLightbox('${p.image}', '${p.name.replace(/'/g, "\\'")}')" class="w-full h-full object-cover cursor-zoom-in group-hover:scale-105 transition-transform duration-500"><span class="absolute top-3 left-3 px-2.5 py-1 rounded-md text-xs font-bold shadow-sm ${getStatusBadgeClass(p.status)}">${getStatusLabel(p.status)}</span>${imgOverlay}</div><div class="p-5 flex-1 flex flex-col justify-between"><div><div class="flex items-center justify-between text-[11px] font-medium text-slate-400 mb-1.5"><span>${p.category}</span><span class="px-2 py-0.5 rounded font-bold ${isOut ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'}">庫存: ${stock}</span></div>${titleHtml}</div><div class="mt-4 pt-3.5 border-t border-slate-100">${isAdmin ? adminControls : clientControls}</div></div></div>`;
    }).join('');

    if (pageBar) {
        if (totalPages <= 1) { pageBar.innerHTML = ''; return; }
        let btns = `<button class="page-btn" ${currentPage === 1 ? 'disabled' : ''} onclick="goPage(${currentPage - 1})">‹ 上一頁</button>`;
        for (let i = 1; i <= totalPages; i++) btns += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="goPage(${i})">${i}</button>`;
        btns += `<button class="page-btn" ${currentPage === totalPages ? 'disabled' : ''} onclick="goPage(${currentPage + 1})">下一頁 ›</button>`;
        pageBar.innerHTML = btns;
    }
}
window.goPage = (p) => { currentPage = p; renderProducts(); document.getElementById('catalogSection')?.scrollIntoView({ behavior: 'smooth' }); };

function compressImage(file, maxSize = 400) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let w = img.width, h = img.height;
                if (w > h && w > maxSize) { h *= maxSize / w; w = maxSize; } else if (h > maxSize) { w *= maxSize / h; h = maxSize; }
                canvas.width = w; canvas.height = h; canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', 0.75));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}
window.updateField = async (id, field, val) => { try { await updateDoc(doc(db, "products", id), { [field]: val }); } catch (e) { alert("更新失敗：" + e.message); } };
window.updateImage = async (id, e) => { const f = e.target.files.item(0); if (f) await updateField(id, 'image', await compressImage(f, 400)); };
window.deleteProduct = async (id) => { if (confirm('確定刪除此卡牌商品？')) await deleteDoc(doc(db, "products", id)); };

window.addProduct = async (e) => {
    e.preventDefault(); const btn = document.getElementById('addBtn'); btn.disabled = true; btn.textContent = "上傳中...";
    let img = "logo.png"; const f = document.getElementById('newImage').files.item(0); if (f) img = await compressImage(f, 400);
    try {
            await addDoc(productsCol, {
            name: document.getElementById('newName').value,
            mainCategory: document.getElementById('newMainCategory')?.value || '綜合館',
            category: document.getElementById('newCategory').value,
            priceTWD: Number(document.getElementById('newPrice').value),
            stock: Number(document.getElementById('newStock').value),
            status: document.getElementById('newStatus').value,
            image: img,
            createdAt: serverTimestamp()
        });

        e.target.reset();
    } catch (err) { alert("上架失敗：" + err.message); } finally { btn.disabled = false; btn.textContent = "+ 雲端上架"; }
};

function renderAdminCategories() {
    const mainEl = document.getElementById('adminMainCatList');
    const subEl = document.getElementById('adminSubCatList');
    const renderChips = (list, emptyMsg) => list.length === 0
        ? `<span class="text-xs text-slate-400">${emptyMsg}</span>`
        : list.map(c => `<span class="inline-flex items-center gap-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-bold px-3 py-1 rounded-full shadow-sm"><span>${c.name}</span><button type="button" onclick="deleteCategory('${c.id}')" style="color:#dc2626;font-weight:900;background:none;border:none;padding:0 3px;cursor:pointer;">✕</button></span>`).join('');

    if (mainEl) mainEl.innerHTML = renderChips(categories.filter(c => (c.type || 'main') === 'main'), '尚未新增大館別（如：寶可夢、海賊王）');
    if (subEl) subEl.innerHTML = renderChips(categories.filter(c => c.type === 'sub'), '預設已有：原箱/盒裝、單卡、鑑定卡、週邊配件（可再新增其他品項）');
}

window.addCategory = async (e, type = 'main') => {
    e.preventDefault();
    const input = document.getElementById(type === 'main' ? 'newMainCatName' : 'newSubCatName');
    const name = input.value.trim();
    if (!name) return;
    try { await addDoc(categoriesCol, { name, type, createdAt: serverTimestamp() }); input.value = ""; }
    catch (err) { alert("新增分類失敗：" + err.message); }
};

window.deleteCategory = async (id) => {
    if (confirm("確定刪除此分類？")) await deleteDoc(doc(db, "categories", id));
};

window.saveMarqueeSetting = async (e) => {
    e.preventDefault();
    try { await setDoc(marqueeDoc, { enabled: document.getElementById('enableMarquee').checked, text: document.getElementById('marqueeTextInput').value.trim() }); alert("跑馬燈公告已儲存並即時更新！"); }
    catch (err) { alert("儲存失敗：" + err.message); }
};

window.savePaymentLink = async (e) => {
    e.preventDefault();
    try {
        await setDoc(settingsDoc, {
            enableCard: document.getElementById('enableCard').checked,
            cardUrl: document.getElementById('cardUrlInput').value.trim(),
            enableEpay: document.getElementById('enableEpay').checked,
            epayUrl: document.getElementById('epayUrlInput').value.trim(),
            enableBank: document.getElementById('enableBank').checked,
            bankInfo: document.getElementById('bankInfoInput').value.trim(),
            lineId: document.getElementById('lineIdInput').value.trim()
        });
        alert("付款方式與官方 LINE 設定已儲存！");
    } catch (err) { alert("儲存失敗：" + err.message); }
};
function renderPaymentOptions() {
    const box = document.getElementById('paymentMethodsContainer'); if (!box) return;
    const opts = [];
    if (paymentConfig.enableCard) opts.push({ val: 'card', label: '💳 線上刷卡' });
    if (paymentConfig.enableEpay) opts.push({ val: 'epay', label: '📱 電子支付' });
    if (paymentConfig.enableBank) opts.push({ val: 'bank', label: '🏦 銀行匯款' });
    if (opts.length === 0) { box.innerHTML = `<div class="text-xs text-slate-400 bg-slate-900 p-3 rounded-lg">目前僅提供客服聯繫對帳</div>`; return; }
    box.innerHTML = opts.map((o, i) => `<label><input type="radio" name="payMethod" value="${o.val}" ${i === 0 ? 'checked' : ''} onchange="handlePayMethodChange()" class="accent-amber-400"><span>${o.label}</span></label>`).join('');
    handlePayMethodChange();
}

window.handlePayMethodChange = () => {
    const selected = document.querySelector('input[name="payMethod"]:checked')?.value;
    const bankBox = document.getElementById('bankAccountDisplay'), btn = document.getElementById('checkoutSubmitBtn');
    if (!bankBox || !btn) return;
    if (selected === 'bank') {
        bankBox.classList.remove('hidden');
        bankBox.innerHTML = `<b>🏦 匯款帳號資訊：</b>${paymentConfig.bankInfo || '請聯繫客服取得帳號'}<br><span class="text-slate-400">送出訂單後將為您保留庫存，請於 24 小時內完成轉帳。</span>`;
        btn.textContent = "確認送出訂單並保留庫存";
    } else {
        bankBox.classList.add('hidden');
        btn.textContent = selected === 'epay' ? "確認訂單並前往電子支付" : "確認訂單並前往線上刷卡";
    }
};
window.addToCart = (id) => {
    const p = products.find(x => x.id === id); if (!p || (p.stock ?? 0) <= 0) return;
    const exist = cart.find(x => x.id === id);
    if (exist) { if (exist.qty >= p.stock) return alert(`「${p.name}」目前最高庫存僅剩 ${p.stock} 件！`); exist.qty++; }
    else cart.push({ id: p.id, name: p.name, priceTWD: p.priceTWD, qty: 1 });
    renderCart();
};

window.changeCartQty = (id, delta) => {
    const idx = cart.findIndex(x => x.id === id); if (idx === -1) return;
    const p = products.find(x => x.id === id), maxStock = p ? (p.stock ?? 0) : 99, nextQty = cart[idx].qty + delta;
    if (nextQty <= 0) cart.splice(idx, 1); else if (nextQty > maxStock) return alert(`庫存不足，最多可購買 ${maxStock} 件`); else cart[idx].qty = nextQty;
    renderCart();
};

function renderCart() {
    const container = document.getElementById('cartItemsContainer'), totalEl = document.getElementById('cartTotalDisplay'), floatBtn = document.getElementById('floatingCartBtn'), badge = document.getElementById('cartCountBadge');
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    if (badge) badge.textContent = totalQty;
    if (floatBtn) floatBtn.classList.toggle('hidden', totalQty === 0);
    if (!container || !totalEl) return;
    if (cart.length === 0) {
        container.innerHTML = `<div class="text-center py-8 text-slate-400 text-sm bg-slate-900/60 rounded-xl border border-slate-700/80">購物車目前是空的，請在上方商品列表點擊「+ 加入購物車」</div>`;
        totalEl.textContent = `${currentCurrency.symbol} 0`; return;
    }
    let totalTWD = 0;
    container.innerHTML = cart.map(item => {
        totalTWD += item.priceTWD * item.qty;
        const unitPrice = (item.priceTWD * currentCurrency.rate).toLocaleString(undefined, { maximumFractionDigits: currentCurrency.code === 'USD' ? 2 : 0 });
        return `<div class="flex items-center justify-between gap-3 bg-slate-900/80 p-3.5 rounded-xl border border-slate-700"><div class="flex-1 min-w-0"><div class="font-bold text-sm text-white truncate">${item.name}</div><div class="text-xs text-amber-400 mt-0.5">${currentCurrency.symbol} ${unitPrice} / 件</div></div><div class="flex items-center gap-2 shrink-0"><button type="button" onclick="changeCartQty('${item.id}', -1)" class="w-7 h-7 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-bold">-</button><span class="w-7 text-center text-sm font-bold">${item.qty}</span><button type="button" onclick="changeCartQty('${item.id}', 1)" class="w-7 h-7 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-bold">+</button></div></div>`;
    }).join('');
    totalEl.textContent = `${currentCurrency.symbol} ${(totalTWD * currentCurrency.rate).toLocaleString(undefined, { maximumFractionDigits: currentCurrency.code === 'USD' ? 2 : 0 })}`;
}
window.submitOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return alert("購物車是空的，請先加入商品！");
    const name = document.getElementById('buyerName').value.trim(), phone = document.getElementById('buyerPhone').value.trim(), address = document.getElementById('buyerAddress').value.trim();
    const method = document.querySelector('input[name="payMethod"]:checked')?.value || 'contact';
    const methodLabels = { card: '💳 線上刷卡', epay: '📱 電子支付', bank: '🏦 銀行匯款', contact: '客服對帳' };
    const targetUrl = method === 'card' ? paymentConfig.cardUrl : (method === 'epay' ? paymentConfig.epayUrl : '');
    if ((method === 'card' || method === 'epay') && !targetUrl) return alert(`管理員尚未設定「${methodLabels[method]}」的收款網址，請改選其他付款方式或聯繫客服！`);

    const btn = document.getElementById('checkoutSubmitBtn'); btn.disabled = true; btn.textContent = "訂單建立與扣庫存中...";
    try {
        for (const item of cart) {
            const p = products.find(x => x.id === item.id);
            if (p) { const newStock = Math.max(0, (p.stock ?? 0) - item.qty); await updateDoc(doc(db, "products", p.id), { stock: newStock, status: newStock === 0 ? "Sold Out" : p.status }); }
        }
        await addDoc(ordersCol, { buyerName: name, buyerPhone: phone, buyerAddress: address, payMethod: methodLabels[method], items: cart, createdAt: serverTimestamp() });

        const totalTWD = cart.reduce((sum, i) => sum + (i.priceTWD * i.qty), 0);
        const itemLines = cart.map(i => `▪ ${i.name} × ${i.qty}`).join('\n');
        const payLinkNote = targetUrl ? `\n付款連結：${targetUrl}` : '';
        const rawLineId = (paymentConfig.lineId || '').trim();
        const sellerNote = rawLineId ? `\n賣家 LINE ID：${rawLineId}` : '';
        const msgText = `【PiJie TCG 新訂單通知】\n買家：${name}\n電話/LINE：${phone}\n地址：${address}\n付款方式：${methodLabels[method]}\n--- 訂購明細 ---\n${itemLines}\n總金額：NT$ ${totalTWD.toLocaleString()}${payLinkNote}`;

        // 自動複製訂單明細到剪貼簿（電腦版、手機版皆通用）
        try { await navigator.clipboard.writeText(msgText); } catch (_) {}

        cart = []; renderCart(); e.target.reset(); renderPaymentOptions();

        // 顯示訂單完成與一鍵傳 LINE 提示框
        showOrderDoneModal(msgText, rawLineId, targetUrl, methodLabels[method]);
    } catch (err) { alert("送出訂單失敗：" + err.message); } finally { btn.disabled = false; handlePayMethodChange(); }
};
function showOrderDoneModal(msgText, lineId, targetUrl, methodLabel) {
    document.getElementById('orderDoneModal')?.remove();
    const cleanId = (lineId || '').trim();
    const addFriendUrl = cleanId ? ("https://line" + ".me/ti/p/~" + encodeURIComponent(cleanId)) : "";
    const shareLineUrl = "https://line" + ".me/R/share?text=" + encodeURIComponent(msgText);

    const modal = document.createElement('div');
    modal.id = 'orderDoneModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.85);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem;';
    modal.innerHTML = `
        <div style="background:#0f172a;border:2px solid #f59e0b;border-radius:16px;max-width:460px;width:100%;padding:1.5rem;color:#fff;box-shadow:0 20px 40px rgba(0,0,0,0.6);">
            <h3 style="font-size:1.2rem;font-weight:900;color:#fbbf24;margin-bottom:0.5rem;">✅ 訂單已成立並為您保留庫存！</h3>
            <p style="font-size:0.84rem;color:#cbd5e1;line-height:1.55;margin-bottom:0.75rem;">
                系統已為您<b style="color:#fbbf24;">自動複製完整訂單明細</b>！<br>
                ⚠️ <b>首次購買請先加入賣家好友</b>（ID：<b style="color:#38bdf8;">${cleanId || '官方客服'}</b>），再於聊天室按 <kbd style="background:#334155;color:#fbbf24;padding:2px 6px;border-radius:4px;font-weight:800;">Ctrl + V</kbd> 或貼上傳送核帳：
            </p>
            <textarea id="orderSummaryCopyBox" readonly style="width:100%;height:130px;background:#020617;color:#fde047;border:1px solid #475569;border-radius:8px;padding:0.65rem;font-size:0.78rem;margin-bottom:0.85rem;resize:none;">${msgText}</textarea>
            <div style="display:flex;flex-direction:column;gap:0.5rem;">
                ${addFriendUrl ? `<a href="${addFriendUrl}" target="_blank" style="background:#0284c7;color:#ffffff;font-weight:800;padding:0.7rem;border-radius:8px;text-align:center;text-decoration:none;">➕ 步驟 1：一鍵加入賣家 LINE 好友 (${cleanId})</a>` : ''}
                <button type="button" onclick="navigator.clipboard.writeText(document.getElementById('orderSummaryCopyBox').value);alert('✅ 已複製訂單明細！請切換到 LINE 聊天室，按 Ctrl + V 貼上傳送給賣家。')" style="background:#f59e0b;color:#020617;font-weight:800;padding:0.7rem;border-radius:8px;border:none;cursor:pointer;">📋 步驟 2：複製明細（電腦版 LINE 按 Ctrl + V 貼上）</button>
                <a href="${shareLineUrl}" target="_blank" style="background:#06c755;color:#ffffff;font-weight:800;padding:0.7rem;border-radius:8px;text-align:center;text-decoration:none;">💬 手機版：一鍵開啟 LINE 選擇賣家傳送</a>
                ${targetUrl ? `<a href="${targetUrl}" target="_blank" style="background:#047857;color:#ffffff;font-weight:800;padding:0.7rem;border-radius:8px;text-align:center;text-decoration:none;">💳 前往「${methodLabel}」付款頁面</a>` : ''}
                <button type="button" onclick="document.getElementById('orderDoneModal').remove()" style="background:#334155;color:#cbd5e1;font-weight:600;padding:0.55rem;border-radius:8px;border:none;cursor:pointer;margin-top:0.25rem;">關閉視窗</button>
            </div>
        </div>`;
    document.body.appendChild(modal);
}
function renderAdminOrders() {
    const listEl = document.getElementById('adminOrderList'), badge = document.getElementById('orderCountBadge');
    if (!listEl) return;
    if (badge) badge.textContent = `${orders.length} 筆訂單`;
    if (orders.length === 0) { listEl.innerHTML = `<div class="text-center py-6 text-slate-400 text-sm bg-white rounded-lg border border-purple-200">目前尚無客戶訂單</div>`; return; }

    listEl.innerHTML = orders.map(o => {
        const timeStr = o.createdAt?.toDate ? o.createdAt.toDate().toLocaleString('zh-TW') : '剛剛';
        const totalTWD = (o.items || []).reduce((sum, i) => sum + (i.priceTWD * i.qty), 0);
        const itemsHtml = (o.items || []).map(i => `<span class="inline-block bg-slate-100 text-slate-800 text-xs px-2 py-0.5 rounded mr-1 mb-1">${i.name} × <b>${i.qty}</b></span>`).join('');
        const isDone = o.orderStatus === '已出貨';
        return `<div class="bg-white p-4 rounded-xl border ${isDone ? 'border-slate-200 opacity-75' : 'border-purple-300'} flex flex-col md:flex-row justify-between gap-3"><div class="space-y-1 flex-1"><div class="flex flex-wrap items-center gap-2"><span class="text-xs font-extrabold px-2 py-0.5 rounded ${isDone ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${o.orderStatus || '待處理 / 核帳中'}</span><span class="font-bold text-slate-900 text-sm">${o.buyerName}</span><span class="text-xs text-slate-500">📞 ${o.buyerPhone}</span><span class="text-[11px] text-slate-400">${timeStr}</span><span class="text-xs font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">${o.payMethod || '未指定'}</span></div><div class="text-xs text-slate-600">📍 收件地址：${o.buyerAddress}</div><div class="pt-1">${itemsHtml}</div></div><div class="flex md:flex-col justify-between items-end gap-2 shrink-0 border-t md:border-t-0 pt-2 md:pt-0 border-slate-100"><div class="text-base font-extrabold text-purple-900">NT$ ${totalTWD.toLocaleString()}</div><div class="flex gap-1.5"><button onclick="toggleOrderStatus('${o.id}', '${isDone ? '待處理 / 核帳中' : '已出貨'}')" class="text-xs px-2.5 py-1 rounded font-bold ${isDone ? 'bg-slate-200 text-slate-700' : 'bg-emerald-600 text-white hover:bg-emerald-500'}">${isDone ? '改回待處理' : '✓ 標記已出貨'}</button><button onclick="deleteOrder('${o.id}')" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-2.5 py-1 rounded font-bold">刪除</button></div></div></div>`;
    }).join('');
}

window.toggleOrderStatus = async (id, nextStatus) => { try { await updateDoc(doc(db, "orders", id), { orderStatus: nextStatus }); } catch (e) { alert("狀態更新失敗：" + e.message); } };
window.deleteOrder = async (id) => { if (confirm("確定刪除此筆客戶訂單紀錄？")) await deleteDoc(doc(db, "orders", id)); };

window.seedDefaultData = async () => {
    if (!confirm('確定匯入 3 筆寶可夢卡牌範例？')) return;
    const samples = [
        { name: "日版 寶可夢 151 強化擴充包 (原箱12盒)", category: "原箱/盒裝", priceTWD: 38500, stock: 5, status: "On Sale", image: "logo.png", createdAt: serverTimestamp() },
        { name: "繁中版 奇幻光輝 擴充包 (單盒)", category: "原箱/盒裝", priceTWD: 1850, stock: 20, status: "Low Stock", image: "logo.png", createdAt: serverTimestamp() },
        { name: "PSA 10 噴火龍 ex SAR 特別藝術版", category: "鑑定卡", priceTWD: 12800, stock: 1, status: "Pre-order", image: "logo.png", createdAt: serverTimestamp() }
    ];
    for (const item of samples) await addDoc(productsCol, item);
};

window.openLightbox = (src, title) => { document.getElementById('lightboxImg').src = src; document.getElementById('lightboxTitle').textContent = title; document.getElementById('imageLightbox').classList.remove('hidden'); };
window.closeLightbox = () => document.getElementById('imageLightbox').classList.add('hidden');
