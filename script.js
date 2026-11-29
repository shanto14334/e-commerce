/*
    // স্লাইডার এবং বাটনগুলো সিলেক্ট করা
    const slider = document.getElementById('trendingSlider');
    const slideLeft = document.getElementById('slideLeft');
    const slideRight = document.getElementById('slideRight');

    // একবার ক্লিকে কতটুকু স্লাইড হবে তা নির্ধারণ করা (একটি কার্ডের সমান)
    const scrollAmount = 180; 

    // বাম দিকের বাটনে ক্লিক করলে
    slideLeft.addEventListener('click', () => {
        slider.scrollBy({
            left: -scrollAmount,
            behavior: 'smooth'
        });
    });

    // ডান দিকের বাটনে ক্লিক করলে
    slideRight.addEventListener('click', () => {
        slider.scrollBy({
            left: scrollAmount,
            behavior: 'smooth'
        });
    });*/
    // ১. ৬টি ডেমো প্রোডাক্টের ডাটা (Array of Objects)
    

    // ২. প্রোডাক্ট কার্ড তৈরির ফাংশন
function createProductCard(product) {
    // 🎯 লোকাল স্টোরেজে চেক করা প্রোডাক্টটি আগে থেকেই উইশলিস্টে আছে কিনা
    const wishlist = JSON.parse(localStorage.getItem('wishlist')) || [];
    const isWishlisted = wishlist.some(item => item.id === product.id);
    
    // হার্ট আইকন সলিড (ভরা) হবে যদি উইশলিস্টে থাকে
    const heartIcon = isWishlisted ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
    const heartColor = isWishlisted ? 'style="color: var(--red-badge);"' : '';
    
    return `
        <div class="product-card" onclick="window.location.href='/single-product.html?id=${product.id}'">
            ${product.has_discount ? `<span class="discount-badge">-${product.discount}%</span>` : ''}
            
            <!-- 🎯 উইশলিস্ট বাটনে ফাংশন এবং প্রোডাক্ট আইডি পাস করা হলো -->
<button class="wishlist-btn" onclick='event.stopPropagation(); toggleWishlist(${JSON.stringify(product).replace(/'/g, "&apos;")}, this)'>
                <i class="${heartIcon}" ${heartColor}></i>
            </button>
            
            <img src="https://merrono.com/${product.thumbnail}" alt="${product.name}" class="product-img">
            <h3 class="product-title">${product.name}</h3>
            <div class="product-sku">SKU: ${product.id}</div>
<div class="price-row">
    <!-- 🎯 বর্তমান দাম (ডিসকাউন্ট থাকলে discounted, নাহলে base) -->
    <span class="current-price">৳${product.has_discount ? product.discounted_price : product.base_price}</span>
    
    <!-- 🎯 কাটা দাম (শুধু ডিসকাউন্ট থাকলে base_price) -->
    ${product.has_discount ? `<span class="old-price">৳${product.base_price}</span>` : ''}
</div>
<button class="add-to-cart-btn" onclick='event.stopPropagation(); addToCart(${JSON.stringify(product).replace(/'/g, "&#39;")})'>
    <i class="fa-solid fa-cart-plus"></i> Add to Cart
</button>
        </div>
    `;
    
}
function toggleWishlist(product, btnElement) {
    let wishlist = JSON.parse(localStorage.getItem('wishlist')) || [];
    const icon = btnElement.querySelector('i');
    const existingIndex = wishlist.findIndex(item => item.id === product.id);

    if (existingIndex > -1) {
        wishlist.splice(existingIndex, 1);
        icon.className = 'fa-regular fa-heart';
        icon.style.color = '';
    } else {
        wishlist.push(product);
        icon.className = 'fa-solid fa-heart';
        icon.style.color = 'var(--red-badge)';
    }
    localStorage.setItem('wishlist', JSON.stringify(wishlist));
      updateWishlistBadge(); 
}
    // ৩. প্রোডাক্ট রেন্ডার করা (Slider এবং Grid এ)
    const sliderContainer = document.getElementById('trendingSlider');
    const gridContainer = document.getElementById('allProductsGrid');

    // Trending Slider এ সব প্রোডাক্ট দেখানো
 /*  products.forEach(product => {
        sliderContainer.innerHTML += createProductCard(product);
    });
*/
    // All Products Grid এ প্রথম ৪টি প্রোডাক্ট দেখানো (যাতে ডিজাইন সুন্দর লাগে)
    

    // ৪. Add to Cart ফাংশন
    let cartCount = 0;
// 🎯 লোকাল স্টোরেজ থেকে কার্ট ডাটা নিয়ে ব্যাজ আপডেট করার ফাংশন
// 🎯 কার্টে প্রোডাক্ট যোগ করার ফাংশন
function addToCart(product, variant = "none") {
    let cartData = JSON.parse(localStorage.getItem('cart'));
    let cart = Array.isArray(cartData) ? cartData : []; 

    // 🎯 প্রোডাক্ট এবং ভ্যারিয়েন্ট মিলে চেক করা
    const existingItemIndex = cart.findIndex(
        item => item.id === product.id && item.selectvariant === variant
    );

    if (existingItemIndex > -1) {
        // আগে থেকেই থাকলে শুধু কোয়ান্টিটি ১ বাড়ানো
        cart[existingItemIndex].quantity += 1;
    } else {
        // 🎯 পুরো প্রোডাক্ট অবজেক্ট কপি করে সাথে ভ্যারিয়েন্ট ও কোয়ান্টিটি যোগ করা
        cart.push({
            ...product,       // পুরো প্রোডাক্ট ডাটা (id, name, price, thumbnail, সব)
            selectvariant: variant, // নতুন ফিল্ড: ভ্যারিয়েন্ট
            quantity: 1       // নতুন ফিল্ড: কোয়ান্টিটি
        });
    }

    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartBadge();
    alert(`"${product.name}" added to cart!`);
}

// 🎯 লোকাল স্টোরেজ থেকে কার্ট ডাটা নিয়ে ব্যাজ আপডেট করার ফাংশন
function updateCartBadge() {
    let cartData = JSON.parse(localStorage.getItem('cart'));
    
    // 🎯 এখানেও চেক করা: ডাটা অ্যারে না হলে খালি অ্যারে নেওয়া
    let cart = Array.isArray(cartData) ? cartData : [];

    // মোট কোয়ান্টিটি হিসাব
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

    // সব কার্ট ব্যাজ আপডেট করা
 const  badge =  document.querySelector("#cartBadge");
        if (totalItems > 0) {
            badge.innerText = totalItems;
            badge.style.display = 'block';
        } else {
            badge.style.display = 'none';
        }
    
}

// 🎯 পেজ লোড হওয়ার সময় কার্ট ব্যাজ আপডেট করা
document.addEventListener('DOMContentLoaded', () => {
    updateCartBadge();
});
// --- Hero Slider Logic ---
// ৪টি র‍্যান্ডম ইমেজের লিংক (আপনি চাইলে পরিবর্তন করতে পারেন)
const heroImages = [
    'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=800&auto=format&fit=crop', // ব্যানার ১
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?q=80&w=800&auto=format&fit=crop', // ব্যানার ২
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=800&auto=format&fit=crop', // ব্যানার ৩
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=800&auto=format&fit=crop'  // ব্যানার ৪
];

const track = document.getElementById('sliderTrack');
const dotsContainer = document.getElementById('sliderDots');
let currentSlide = 0;
let slideInterval;

// ১. ইমেজ এবং ডট তৈরি করা
heroImages.forEach((imgUrl, index) => {
    // ইমেজ তৈরি
    const img = document.createElement('img');
    img.src = imgUrl;
    track.appendChild(img);

    // ডট তৈরি
    const dot = document.createElement('div');
    dot.classList.add('dot');
    if (index === 0) dot.classList.add('active'); // প্রথম ডট অ্যাক্টিভ থাকবে
    dot.addEventListener('click', () => goToSlide(index)); // ডটে ক্লিক করলে স্লাইড হবে
    dotsContainer.appendChild(dot);
});

// ২. নির্দিষ্ট স্লাইডে যাওয়ার ফাংশন
function goToSlide(index) {
    currentSlide = index;
    // ট্র্যাকটিকে বাম দিকে সরানো (100% করে)
    track.style.transform = `translateX(-${currentSlide * 100}%)`;
    
    // ডট আপডেট করা
    const dots = document.querySelectorAll('.dot');
    dots.forEach(d => d.classList.remove('active'));
    dots[currentSlide].classList.add('active');
}

// ৩. পরবর্তী স্লাইডে যাওয়ার ফাংশন
function nextSlide() {
    currentSlide = (currentSlide + 1) % heroImages.length; // শেষ ইমেজের পর আবার প্রথমটায় ফিরে যাবে
    goToSlide(currentSlide);
}

// ৪. অটো স্লাইডার চালু করা (প্রতি ৩ সেকেন্ডে একবার পরিবর্তন হবে)
function startSlider() {
    slideInterval = setInterval(nextSlide, 3000); 
}

// ৫. স্লাইডারে মাউস বা আঙুল স্পর্শ করলে অটো স্লাইড বন্ধ হবে (ইউজার এক্সপেরিয়েন্স ভালো হওয়ার জন্য)
const heroSlider = document.getElementById('heroSlider');
heroSlider.addEventListener('touchstart', () => clearInterval(slideInterval));
heroSlider.addEventListener('touchend', () => startSlider());
heroSlider.addEventListener('mouseenter', () => clearInterval(slideInterval));
heroSlider.addEventListener('mouseleave', () => startSlider());
// স্লাইডার শুরু করা
startSlider();
// --- Dynamic Categories Logic ---
// ১. ক্যাটাগরির ডাটা (Array of Objects)
const categoriesData = [
    { id: '', name: 'View All', icon: 'fa-solid fa-border-all' },
    { name: 'Airports', icon: 'fa-solid fa-headphones' },
    { name: 'Audio conv...', icon: 'fa-solid fa-cable-car' },
    { name: 'Cable', icon: 'fa-solid fa-plug' },
    { name: 'Smart Watch', icon: 'fa-solid fa-clock' }, // নতুন যোগ করা হয়েছে
    { name: 'Charger', icon: 'fa-solid fa-bolt' }      // নতুন যোগ করা হয়েছে
];

// ২. কন্টেইনার সিলেক্ট করা
const categoryContainer = document.getElementById('categoryContainer');

// ৩. ডাটা লুপ করে HTML তৈরি করা এবং কন্টেইনারে বসানো
categoriesData.forEach(category => {
    const categoryDiv = document.createElement('div');
    categoryDiv.classList.add('category-item');
    
    // 🎯 এখানে <a> ট্যাগ ব্যবহার করা হলো যাতে href="#allProducts" কাজ করে
    categoryDiv.innerHTML = `
        <a href="#Allproduct" style="text-decoration: none; color: inherit; display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%;">
            <div class="category-icon"><i class="${category.icon}"></i></div>
            <span>${category.name}</span>
        </a>
    `;
    
    // ক্লিক ইভেন্ট (ফিল্টার লজিক)
    categoryDiv.addEventListener('click', (e) => {
        // 🎯 ডিফল্ট অ্যাকশন (স্ক্রল) ঠেকানো, তবে আমরা নিজেরাই স্ক্রল করব
        // e.preventDefault(); 
        
        console.log(`${category.name} clicked, ID: ${category.id}`);
        
        // ১. গ্লোবাল ফিল্টার স্টেট আপডেট
        if (category.id) {
            currentFilters.category_id = category.id;
        } else {
            currentFilters.category_id = '';
        }
        
        // ২. ফিল্টার পপআপের সিলেক্ট বক্সেও ভ্যালু সেট করা
        const filterSelect = document.getElementById('filterCategory');
        if (filterSelect) {
            filterSelect.value = category.id || '';
        }

        // ৩. নতুন ফিল্টার অনুযায়ী ডাটা লোড করা
        fetchdata(1); 
    });

    categoryContainer.appendChild(categoryDiv);
});
// গ্লোবাল ভেরিয়েবল (বর্তমানে কোন পেজে আছি তা ট্র্যাক করার জন্য)
let currentPage = 1;
let isLoading = false;

// গ্লোবালি ফিল্টার স্টেট রাখার জন্য (সার্চ ও ফিল্টার প্যারামিটার)
let currentFilters = {};

async function fetchdata(page = 1) {
    if (isLoading) return;
    isLoading = true;
    
    if (loadMoreBtn) {
        loadMoreBtn.innerText = 'Loading...';
        loadMoreBtn.style.pointerEvents = 'none';
    }
    
    try {
        // 🎯 ১. URL তৈরি (পেজ নাম্বার + ফিল্টার প্যারামিটার)
        let url = `http://localhost:3000/products?page=${page}`;
        
        // ফিল্টারগুলো URL-এ যুক্ত করা
        if (currentFilters.q) url += `&q=${encodeURIComponent(currentFilters.q)}`;
        if (currentFilters.category_id) url += `&category_id=${currentFilters.category_id}`;
        if (currentFilters.min_price) url += `&min_price=${currentFilters.min_price}`;
        if (currentFilters.max_price) url += `&max_price=${currentFilters.max_price}`;
        
        console.log("Fetching URL:", url); // 🔍 চেক করার জন্য
        
        const response = await fetch(url);
        
        if (response.ok) {
            const data = await response.json();
            console.log("Page", page, "Data:", data);
            
            // 🎯 ২. যদি প্রথম পেজ হয়, তবে আগের ডাটা মুছে ফেলা (সার্চ বা ফিল্টার পরিবর্তনের জন্য)
            if (page === 1) {
                allProductsGrid.innerHTML = '';
            }
            
            // ৩. প্রোডাক্ট গ্রিডে ডাটা অ্যাপেন্ড করা
            data.data.forEach(product => {
                allProductsGrid.innerHTML += createProductCard(product);
            });
            
            // ৪. পরবর্তী পেজের জন্য currentPage আপডেট
            currentPage = page;
            
            // ৫. next page চেক
            if (!data.links || !data.links.next) {
                if (loadMoreBtn) {
                    loadMoreBtn.innerText = 'No More Products';
                    loadMoreBtn.style.pointerEvents = 'none';
                    loadMoreBtn.style.backgroundColor = '#ccc';
                }
            } else {
                if (loadMoreBtn) {
                    loadMoreBtn.innerText = 'Load More';
                    loadMoreBtn.style.pointerEvents = 'auto';
                    loadMoreBtn.style.backgroundColor = 'var(--primary-color)'; // রঙ ফিরিয়ে আনা
                }
            }
            
        } else {
            console.error("Server Error:", response.status);
        }
    } catch (e) {
        console.log("Fetch Error:", e);
        if (loadMoreBtn) loadMoreBtn.innerText = 'Try Again';
    } finally {
        isLoading = false;
        if (loadMoreBtn) loadMoreBtn.style.pointerEvents = 'auto';
    }
}

// ----------------------------------------------------
// Load More বাটনে ক্লিক করার ইভেন্ট লিসেনার
// ----------------------------------------------------

   const loadMoreBtn = document.getElementById('loadMoreBtn');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                fetchdata(currentPage + 1);
            });
        }
// ----------------------------------------------------
// পেজ লোড হওয়ার সময় প্রথমবার কল করা (Page 1)
// ----------------------------------------------------
fetchdata(1);
// Categories ফেচ এবং রেন্ডার করার ফাংশন
// Categories ফেচ এবং রেন্ডার করার ফাংশন
async function fetchCategories() {
    const categoryContainer = document.getElementById('categoryContainer');
    
    // 🎯 আপনার পছন্দের ৫টি ক্যাটাগরির নাম
    const allowedCategoryNames = ["Gadgets", "Electronics item", "Watch", "Global Produtc", "Kids Zone"];
    
    try {
        const response = await fetch('http://localhost:3000/categories');
        
        if(response.ok) {
            const result = await response.json();
            const allCategories = result.data || result; 
            console.log("Categories API:", allCategories);

            categoryContainer.innerHTML = ''; // কন্টেইনার ক্লিয়ার

            // 🎯 ১. সবার আগে "View All" ক্যাটাগরি রেন্ডার করা
            const viewAllDiv = document.createElement('div');
            viewAllDiv.classList.add('category-item');
            viewAllDiv.innerHTML = `
                <a href="#Allproduct" style="text-decoration: none; color: inherit; display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%;">
                    <div class="category-icon">
                        <i class="fa-solid fa-border-all"></i>
                    </div>
                    <span>View All</span>
                </a>
            `;
            viewAllDiv.addEventListener('click', () => {
                currentFilters.category_id = '';
                const filterSelect = document.getElementById('filterCategory');
                if (filterSelect) filterSelect.value = '';
                fetchdata(1);
            });
            categoryContainer.appendChild(viewAllDiv);

            // 🎯 ২. API থেকে আসা ক্যাটাগরিগুলোর মধ্যে শুধু পছন্দের ৫টি ফিল্টার করা
            const filteredCategories = allCategories.filter(cat => 
                allowedCategoryNames.includes(cat.name)
            );

            filteredCategories.forEach(category => {
                const imageUrl = category.icon ? category.icon : null;
                
                const categoryDiv = document.createElement('div');
                categoryDiv.classList.add('category-item');
                
                const iconClass = category.icon ? category.icon : 'fa-solid fa-tags'; 
                
                categoryDiv.innerHTML = `
                    <a href="#Allproduct" style="text-decoration: none; color: inherit; display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%;">
                        <div class="category-icon">
                            ${imageUrl 
                                ? `<img src="https://merrono.com/${imageUrl}" style="width:100%; height:100%; object-fit:cover; border-radius:15px;">` 
                                : `<i class="${iconClass}"></i>`
                            }
                        </div>
                        <span>${category.name}</span>
                    </a>
                `;

                categoryDiv.addEventListener('click', () => {
                    console.log(`${category.name} clicked, ID: ${category.id}`);
                    
                    if (category.id) {
                        currentFilters.category_id = category.id;
                    } else {
                        currentFilters.category_id = '';
                    }
                    
                    const filterSelect = document.getElementById('filterCategory');
                    if (filterSelect) {
                        filterSelect.value = category.id || '';
                    }

                    fetchdata(1); 
                });

                categoryContainer.appendChild(categoryDiv);   
            });
        }
    } catch (error) {
        console.log("Error loading categories:", error);
    }
}
// --- Search & Filter Logic ---
const searchInput = document.getElementById('searchInput');
const suggestionBox = document.getElementById('searchSuggestions');
let searchTimeout = null;

// ১. টাইপ করার সাথে সাথে সাজেশন (Debounce)
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim().toLowerCase();
    
    clearTimeout(searchTimeout);
    if (query.length < 2) {
        suggestionBox.style.display = 'none';
        return;
    }

    searchTimeout = setTimeout(async () => {
        try {
            let products = [];

            // 🎯 ১. সার্ভারের /products এ কল (SKU/আইডি হলে সার্ভার হ্যান্ডেল করবে)
            const res = await fetch(`http://localhost:3000/products?q=${encodeURIComponent(query)}&per_page=10`);
            if (res.ok) {
                const result = await res.json();
                products = result.data || [];
            }

            // 🎯 ২. যদি প্রোডাক্ট না পাওয়া যায়, তবে ক্যাটাগরি সার্চ
            if (products.length === 0) {
                const catRes = await fetch('http://localhost:3000/categories');
                if (catRes.ok) {
                    const catResult = await catRes.json();
                    const allCategories = catResult.data || catResult;
                    
                    const matchedCategory = allCategories.find(cat => 
                        cat.name.toLowerCase().includes(query)
                    );

                    if (matchedCategory) {
                        const catProductRes = await fetch(`http://localhost:3000/products?category_id=${matchedCategory.id}&per_page=10`);
                        if (catProductRes.ok) {
                            const catProductResult = await catProductRes.json();
                            products = catProductResult.data || [];
                        }
                    }
                }
            }

            // 🎯 ৩. সাজেশন তৈরি
            if (products.length > 0) {
                let html = '';
                products.slice(0, 5).forEach(p => {
                    const img = p.thumbnail ? `https://merrono.com/${p.thumbnail}` : 'https://via.placeholder.com/30';
                    const categoryName = p.category ? p.category.name : '';
                    
                    html += `
                        <div class="suggestion-item" onclick="goToProduct(${p.id})">
                            <img src="${img}" alt="${p.name}">
                            <div class="suggestion-info">
                                <span class="suggestion-name">${p.name}</span>
                                <span class="suggestion-meta">
                                    SKU: ${p.id} ${categoryName ? `| ${categoryName}` : ''}
                                </span>
                            </div>
                        </div>
                    `;
                });
                suggestionBox.innerHTML = html;
                suggestionBox.style.display = 'block';
            } else {
                suggestionBox.innerHTML = `<div class="suggestion-item" style="justify-content: center; color: var(--text-light);">No results found for "${query}"</div>`;
                suggestionBox.style.display = 'block';
            }

        } catch (error) { 
            console.log(error); 
        }
    }, 500);
});
// 🎯 উইশলিস্ট কাউন্ট আপডেট করার ফাংশন
function updateWishlistBadge() {
    const wishlist = JSON.parse(localStorage.getItem('wishlist')) || [];
    const badge = document.getElementById('wishlistBadge');
    
    if (badge) {
        if (wishlist.length > 0) {
            badge.innerText = wishlist.length;
            badge.style.display = 'block'; // সংখ্যা থাকলে দেখাবে
        } else {
            badge.style.display = 'none'; // খালি থাকলে হাইড
        }
    }
}

// পেজ লোড হওয়ার সময় কাউন্ট দেখানো
document.addEventListener('DOMContentLoaded', () => {
    updateWishlistBadge();
});
// বাইরে ক্লিক করলে সাজেশন বন্ধ হবে
document.addEventListener('click', (e) => {
    if (!searchInput.contains(e.target) && !suggestionBox.contains(e.target)) {
        suggestionBox.style.display = 'none';
    }
});

// ২. সার্চ বাটনে ক্লিক করলে বা এন্টার চাপলে
function performSearch() {
    const query = document.getElementById('searchInput').value.trim();
    
    // 🎯 ফিল্টার স্টেট আপডেট
    currentFilters.q = query;
    
    // সাজেশন বন্ধ করা
    document.getElementById('searchSuggestions').style.display = 'none';
    
    // নতুন সার্চের জন্য পেজ ১ থেকে শুরু
    fetchdata(1);
}
searchInput.addEventListener('keypress', (e) => {
    if(e.key === 'Enter') performSearch();
});
// 🎯 প্রোডাক্ট পেজে যাওয়ার ফাংশন
function goToProduct(productId) {
    // সাজেশন বক্স বন্ধ করা
    document.getElementById('searchSuggestions').style.display = 'none';
    
    // প্রোডাক্ট পেজে রিডাইরেক্ট করা
    window.location.href = `/single-product.html?id=${productId}`;
}
// ৩. ফিল্টার পপআপ ওপেন/ক্লোজ
function openFilterPopup() {
    document.getElementById('filterModal').style.display = 'flex';
    loadFilterCategories(); // ক্যাটাগরি লোড করা
}

function closeFilterPopup() {
    document.getElementById('filterModal').style.display = 'none';
}

// ৪. ফিল্টারে ক্যাটাগরি লোড করা
async function loadFilterCategories() {
    const select = document.getElementById('filterCategory');
    if(select.options.length > 1) return; // আগেই লোড হয়ে থাকলে আর লোড হবে না

    // 🎯 আপনার পছন্দের ৫টি ক্যাটাগরির নাম
    const allowedCategoryNames = ["Gadgets", "Electronics item", "Watch", "Global Produtc", "Kids Zone"];

    try {
        const res = await fetch('http://localhost:3000/categories');
        if(res.ok) {
            const result = await res.json();
            const categories = result.data || result;
            
            // 🎯 ফিল্টার করা: শুধু allowedCategoryNames-এর ভেতরের নামগুলো রাখা
            const filteredCategories = categories.filter(cat => 
                allowedCategoryNames.includes(cat.name)
            );

            filteredCategories.forEach(cat => {
                const opt = document.createElement('option');
                opt.value = cat.id;
                opt.innerText = cat.name;
                select.appendChild(opt);
            });
        }
    } catch (e) { console.log(e); }
}
// ৫. ফিল্টার রিসেট
function resetFilters() {
    document.getElementById('filterCategory').value = '';
    document.getElementById('filterMinPrice').value = '';
    document.getElementById('filterMaxPrice').value = '';

    // 🎯 ফিল্টার স্টেট রিসেট
    currentFilters.category_id = '';
    currentFilters.min_price = '';
    currentFilters.max_price = '';
    
    // সার্চ কুয়েরিও রাখতে চাইলে মুছবেন না, নাহলে:
    // currentFilters.q = '';
    // document.getElementById('searchInput').value = '';

    closeFilterPopup();
    fetchdata(1); // রিসেট করে আবার লোড
}

// ৬. ফিল্টার অ্যাপ্লাই
function applyFilters() {
    const category_id = document.getElementById('filterCategory').value;
    const min_price = document.getElementById('filterMinPrice').value;
    const max_price = document.getElementById('filterMaxPrice').value;

    // 🎯 ফিল্টার স্টেট আপডেট
    currentFilters.category_id = category_id;
    currentFilters.min_price = min_price;
    currentFilters.max_price = max_price;

    closeFilterPopup();
    fetchdata(1); // নতুন ফিল্টারে পেজ ১ থেকে লোড
}
// পেজ লোড হওয়ার সময় ক্যাটাগরি ফেচ কল করা
fetchCategories();
