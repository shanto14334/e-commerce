const express = require("express");
const cors = require("cors");
const fs = require('fs');
const path = require('path');

// 🎯 অর্ডার সেভ করার ফাইলের পাথ
const ordersFilePath = path.join(__dirname, 'orders.json');
const app = express();
// 👇 এই লাইনটি অবশ্যই থাকতে হবে
app.use(express.json()); 
app.use(cors());
// 🎯 স্ট্যাটিক ফাইল সার্ভ করা (এটি জরুরি)
app.use(cors({
    origin: '*',
    allowedHeaders: ['Content-Type', 'x-affiliate-token', 'Authorization']
}));
const API_KEY = "6Na4xhFqj5KYARNMybPyPLrFSRA2vJgW";
const SECRET_KEY = "AYXhVNFkcaQDa0IASayq8A35TG6tcPm3pwqTwYY5OJ6geNnwc4FKrAPyJ1Jn4ZW7";
// 🌐 গ্লোবাল ক্যাশ ভেরিয়েবল
let cachedProducts = null; 
let isCacheReady = false;
// 🎯 হেল্পার ফাংশন: প্রোডাক্ট ID থেকে ফিক্সড ডিসকাউন্ট বের করা
function getFixedDiscount(productId) {
    // ৫ থেকে ২০ এর মধ্যে ডিসকাউন্ট (ID এর ভিত্তিতে)
    return (productId % 16) + 5; // 5, 6, 7 ... 20
}

// 🎯 হেল্পার ফাংশন: প্রোডাক্টের প্রাইস মডিফাই করা
function applyDiscount(product) {
    const originalBasePrice = product.base_price || 0;
    
    // ৫০% বাড়ানো (base price)
    const newBasePrice = Math.round(originalBasePrice * 1.5);
    
    // ফিক্সড ডিসকাউন্ট পার্সেন্ট
    const discountPercent = getFixedDiscount(product.id);
    
    // নতুন ডিসকাউন্ট প্রাইস
    const newDiscountedPrice = Math.round(newBasePrice * (1 - discountPercent / 100));

    product.base_price = newBasePrice;
    product.discounted_price = newDiscountedPrice;
    product.has_discount = true;
    product.discount = discountPercent;
    
    return product;
}
app.get("/products", async (req, res) => {
  try {
    const page = req.query.page || 1;
    const perPage = 20;

    // ফিল্টার প্যারামিটার
    const q = req.query.q || "";
    const category_id = req.query.category_id || "";
    const min_price = req.query.min_price || "";
    const max_price = req.query.max_price || "";
    const sort = req.query.sort || "newest";

    // 🎯 SKU/ID দিয়ে সার্চ (যদি q শুধু সংখ্যা হয়)
    if (q && /^\d+$/.test(q)) {
      console.log("Searching by SKU/ID:", q);
      
      const singleResponse = await fetch(`https://merrono.com/api/v3/products/${q}`, {
        method: "GET",
        headers: {
          "Accept": "application/json",
          "X-API-KEY": API_KEY,
          "X-SECRET-KEY": SECRET_KEY
        }
      });

      if (singleResponse.ok) {
        const singleData = await singleResponse.json();
        if (singleData.data) {
          // 🎯 একক প্রোডাক্টকে লিস্ট আকারে রিটার্ন (ফ্রন্টএন্ডের জন্য)
          let product = applyDiscount(singleData.data);
          return res.status(200).json({
            data: [product],
            links: { next: null }
          });
        }
      }
      
      return res.status(200).json({ data: [], links: { next: null } });
    }

    // সাধারণ সার্চ (নাম দিয়ে)
    let url = `https://merrono.com/api/v3/products?page=${page}&per_page=${perPage}&sort=${sort}`;
    if (q) url += `&q=${encodeURIComponent(q)}`;
    if (category_id) url += `&category_id=${category_id}`;
    if (min_price) url += `&min_price=${min_price}`;
    if (max_price) url += `&max_price=${max_price}`;

    console.log("Fetching URL:", url);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY
      },
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.log("Merrono Response Error:", response.status);
      return res.status(response.status).json({ error: "Failed to fetch from Merrono" });
    }

    const data = await response.json();

    // 🎯 প্রাইস মডিফিকেশন
    if (data.data && Array.isArray(data.data)) {
      data.data = data.data.map(product => applyDiscount(product));
    }
    
    res.status(200).json(data);

  } catch (error) {
    console.log("Server Error:", error.message);
    res.status(500).json({ error: error.message });
  }
});
// ==========================================
// Categories API Endpoint
// ==========================================
app.get("/categories", async (req, res) => {
  try {
    // Merrono API থেকে ক্যাটাগরি ডাটা ফেচ করা
    // (নোট: যদি ক্যাটাগরির জন্য আলাদা এন্ডপয়েন্ট থাকে, তবে URL টি পরিবর্তন করবেন)
    const response = await fetch(
      "https://merrono.com/api/v3/categories", 
      {
        method: "GET",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
          "X-API-KEY": API_KEY,
          "X-SECRET-KEY": SECRET_KEY
        }
      }
    );

    const data = await response.json();

    // যদি Merrono API এর রেসপন্স স্ট্যাটাস 200 না হয়
    if (!response.ok) {
       return res.status(response.status).json(data);
    }

    res.status(200).json(data);

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});
// 🎯 Related Products API (with Pagination)
app.get("/products/:id/related", async (req, res) => {
  try {
    const productId = req.params.id;
    const page = req.query.page || 1;
    const perPage = 10;

    const response = await fetch(
      `https://merrono.com/api/v3/products/${productId}/related?page=${page}&per_page=${perPage}`, 
      {
        method: "GET",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
          "X-API-KEY": API_KEY,
          "X-SECRET-KEY": SECRET_KEY
        }
      }
    );

    const data = await response.json();
    if (data.data && Array.isArray(data.data)) {
      data.data = data.data.map(product => applyDiscount(product));
    }
    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    res.status(200).json(data);

  } catch (error) {
    console.log("Related Products Error:", error);
    res.status(500).json({ error: error.message });
  }
});
app.get("/products/:id", async (req, res) => {
  try {
    const productId = req.params.id;
    
    const response = await fetch(
      `https://merrono.com/api/v3/products/${productId}`,
      {
        method: "GET",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
          "X-API-KEY": API_KEY,
          "X-SECRET-KEY": SECRET_KEY
        }
      }
    );

    const data = await response.json();
   // 🎯 প্রাইস মডিফিকেশন
    if (data.data) {
      applyDiscount(data.data);
    }
    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    res.status(200).json(data);

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});
// ==========================================
// Cart API Endpoints
// ==========================================

// ১. বর্তমান কার্ট এবং সামারি দেখা
app.get("/cart", async (req, res) => {
  try {
    const response = await fetch("https://merrono.com/api/v3/cart", {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY,
        // "Authorization": `Bearer ${token}` // ইউজার লগইন থাকলে
      }
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ২. কার্টে নতুন প্রোডাক্ট যোগ করা (Add a product variant)
app.post("/cart/items", async (req, res) => {
  try {
    // ১. ফ্রন্টএন্ড থেকে ডাটা রিসিভ করা
   const { product_id, variant, quantity, seller_price } = req.body;   
 console.log("1. Frontend Data:", req.body);

    // ২. Merrono API তে রিকোয়েস্ট পাঠানো
    const response = await fetch("https://merrono.com/api/v3/cart/items", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY
      },
      body: JSON.stringify({
        product_id: parseInt(product_id),
        variant: variant || "",
        quantity: parseInt(quantity),
    seller_price:parseInt(seller_price)
      })
    });

    // ৩. Merrono API থেকে রেসপন্স নেওয়া (টেক্সট হিসেবে নিয়ে পরে পার্স করা নিরাপদ)
    const textData = await response.text();
    let data;
    
    try {
      data = JSON.parse(textData); // JSON পার্স করার চেষ্টা
    } catch (e) {
      // যদি Merrono কোনো HTML বা অবৈধ JSON পাঠায়
      console.log("Merrono Raw Response:", textData);
      return res.status(500).json({ error: "Invalid response from Merrono API" });
    }

    console.log("2. Merrono Status:", response.status);
    console.log("3. Merrono Data:", data);

    // ৪. যদি Merrono API এরর দেয় (যেমন 422 বা 400)
    if (!response.ok) {
      // Merrono এর এরর মেসেজ ফ্রন্টএন্ডে পাঠানো
      return res.status(response.status).json({ 
        error: data.message || "Validation Error from Merrono",
        details: data.errors || data 
      });
    }

    // ৫. সফল হলে ডাটা ফেরত পাঠানো
    res.status(200).json(data);

  } catch (error) {
    // ৬. সার্ভারের যেকোনো ক্র্যাশ এখানে ধরা পড়বে
    console.error("Server Error:", error);
    res.status(500).json({ error: error.message });
  }
});
// ৩. কার্টের আইটেমের পরিমাণ আপডেট করা (Update cart quantity)
app.patch("/cart/items/:id", async (req, res) => {
  try {
    const itemId = req.params.id;
    const response = await fetch(`https://merrono.com/api/v3/cart/items/${itemId}`, {
      method: "PATCH",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY
      },
      body: JSON.stringify(req.body) // { quantity: 3 }
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ৪. কার্ট থেকে একটি আইটেম রিমুভ করা (Remove one cart item)
app.delete("/cart/items/:id", async (req, res) => {
  try {
    const itemId = req.params.id;
    const response = await fetch(`https://merrono.com/api/v3/cart/items/${itemId}`, {
      method: "DELETE",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY
      }
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ৫. পুরো কার্ট খালি করা (Clear the cart)
app.delete("/cart", async (req, res) => {
  try {
    const response = await fetch("https://merrono.com/api/v3/cart", {
      method: "DELETE",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY
      }
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// Payment Methods API
app.get("/payment-methods", async (req, res) => {
  try {
    const response = await fetch("https://merrono.com/api/v3/payment-methods", {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY
      }
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    res.status(200).json(data);

  } catch (error) {
    console.log("Payment Methods Error:", error);
    res.status(500).json({ error: error.message });
  }
});
// Address Create API
app.post("/addresses", async (req, res) => {
  try {
    console.log("Address Data:", req.body);

    const response = await fetch("https://merrono.com/api/v3/addresses", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY
      },
      body: JSON.stringify(req.body)
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    res.status(200).json(data);
  } catch (error) {
    console.log("Address Error:", error);
    res.status(500).json({ error: error.message });
  }
});


// ==========================================
// DYNAMIC PRODUCT SEO ROUTE
// ==========================================

app.get("/single-product.html", async (req, res) => {
    try {
        const productId = req.query.id;

        if (!productId || !/^\d+$/.test(productId)) {
            return res.status(400).send("Invalid Product ID");
        }

        // Merrono থেকে প্রোডাক্ট ডাটা নেওয়া
        const response = await fetch(
            `https://merrono.com/api/v3/products/${productId}`,
            {
                method: "GET",
                headers: {
                    "Accept": "application/json",
                    "X-API-KEY": API_KEY,
                    "X-SECRET-KEY": SECRET_KEY
                }
            }
        );

        if (!response.ok) {
            return res.status(response.status).send("Product not found");
        }

        const data = await response.json();

        if (!data.data) {
            return res.status(404).send("Product not found");
        }

        // আপনার বিদ্যমান Discount Function ব্যবহার
        let product = data.data;
        const discountedProduct = applyDiscount(product);

        if (discountedProduct) {
            product = discountedProduct;
        }

        // Product Information
        const name = product.name || "Kankrit Gadgets Product";

        const description = product.description
            ? product.description
                .replace(/<[^>]*>/g, "")
                .replace(/\s+/g, " ")
                .trim()
                .substring(0, 300)
            : "Kankrit Gadgets - আপনার বিশ্বস্ত অনলাইন শপ";

        const price = Number(
            product.has_discount
                ? product.discounted_price
                : product.base_price
        ) || 0;

        const imageUrl = product.thumbnail
            ? (
                /^https?:\/\//i.test(product.thumbnail)
                    ? product.thumbnail
                    : `https://merrono.com/${product.thumbnail.replace(/^\/+/, "")}`
            )
            : "";

        // Render URL
        const baseUrl = `${req.protocol}://${req.get("host")}`;

        const productUrl =
            `${baseUrl}/single-product.html?id=${encodeURIComponent(productId)}`;

        // HTML Escape
        const escapeHTML = (value) => String(value).replace(
            /[&<>"']/g,
            char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[char]
        );

        // HTML File Read
        let html = await fs.promises.readFile(
            path.join(__dirname, "single-product.html"),
            "utf8"
        );

        // পুরোনো SEO Meta Tag সরানো
        function removeMeta(attr, value) {
            const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

            const regex = new RegExp(
                `<meta\\b(?=[^>]*\\b${attr}\\s*=\\s*["']${escaped}["'])[^>]*>`,
                "gi"
            );

            html = html.replace(regex, "");
        }

        [
            ["name", "description"],
            ["name", "twitter:card"],
            ["name", "twitter:title"],
            ["name", "twitter:description"],
            ["name", "twitter:image"],
            ["property", "og:title"],
            ["property", "og:description"],
            ["property", "og:image"],
            ["property", "og:url"],
            ["property", "og:type"],
            ["property", "og:site_name"],
            ["property", "og:locale"],
            ["property", "product:price:amount"],
            ["property", "product:price:currency"]
        ].forEach(([attr, value]) => removeMeta(attr, value));

        // পুরোনো Title এবং Canonical সরানো
        html = html.replace(
            /<title\b[^>]*>[\s\S]*?<\/title>/i,
            ""
        );

        html = html.replace(
            /<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/gi,
            ""
        );

        // নতুন SEO Meta Tags
        const metaTags = `
<title>${escapeHTML(name)} - NextShop</title>

<meta name="description" content="${escapeHTML(description)}">

<meta property="og:title" content="${escapeHTML(name)} - NextShop">
<meta property="og:description" content="${escapeHTML(description)}">
${imageUrl ? `<meta property="og:image" content="${escapeHTML(imageUrl)}">` : ""}
<meta property="og:url" content="${escapeHTML(productUrl)}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="NextShop">
<meta property="og:locale" content="bn_BD">

<meta property="product:price:amount" content="${price}">
<meta property="product:price:currency" content="BDT">

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHTML(name)} - NextShop">
<meta name="twitter:description" content="${escapeHTML(description)}">
${imageUrl ? `<meta name="twitter:image" content="${escapeHTML(imageUrl)}">` : ""}

<link rel="canonical" href="${escapeHTML(productUrl)}">
`;

        // Google Product Structured Data
        const structuredData = {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": name,
            "description": description,
            "sku": String(product.id || productId),
            "url": productUrl,
            ...(imageUrl ? { "image": [imageUrl] } : {}),
            "offers": {
                "@type": "Offer",
                "url": productUrl,
                "priceCurrency": "BDT",
                "price": price,
                "seller": {
                    "@type": "Organization",
                    "name": "NextShop"
                }
            }
        };

        const jsonLD = `
<script type="application/ld+json">
${JSON.stringify(structuredData).replace(/</g, "\\u003c")}
</script>
`;

        // Head এর মধ্যে SEO বসানো
        html = html.replace(
            /<\/head>/i,
            `${metaTags}\n${jsonLD}\n</head>`
        );

        // HTML পাঠানো
        res.set("Content-Type", "text/html; charset=utf-8");
        res.set("Cache-Control", "no-cache");

        res.send(html);

    } catch (error) {
        console.error("Product SEO Error:", error);

        res.status(500).send("Failed to load product page");
    }
});

// ==========================================
// Checkout Preview API
// ==========================================
app.post("/checkout/preview", async (req, res) => {
  try {
    console.log("Preview Request Body:", req.body);

    const response = await fetch("https://merrono.com/api/v3/checkout/preview", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-API-KEY": API_KEY,
        "X-SECRET-KEY": SECRET_KEY
      },
      body: JSON.stringify(req.body)
    });

    const data = await response.json();
    console.log("Preview Response from Merrono:", data);

    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    res.status(200).json(data);

  } catch (error) {
    console.log("Preview Error:", error);
    res.status(500).json({ error: error.message });
  }
});
app.post("/orders", async (req, res) => {
  try {
    console.log("Order Request:", req.body);

    // 🎯 অর্ডার ডাটা (req.body-তে সব তথ্য আছে)
    const newOrder = {
      ...req.body,
      received_at: new Date().toISOString()
    };

    // 🎯 orders.json-এ সেভ
    let existingOrders = [];
    if (fs.existsSync(ordersFilePath)) {
      try {
        const fileContent = fs.readFileSync(ordersFilePath, 'utf8');
        existingOrders = fileContent ? JSON.parse(fileContent) : [];
        if (!Array.isArray(existingOrders)) existingOrders = [];
      } catch (e) {
        existingOrders = [];
      }
    }

    existingOrders.push(newOrder);
    fs.writeFileSync(ordersFilePath, JSON.stringify(existingOrders, null, 2), 'utf8');

    // 🎯 রেসপন্স
    res.status(200).json({
      success: true,
      message: "Order placed successfully",
      data: newOrder
    });

  } catch (error) {
    console.log("Order Error:", error);
    res.status(500).json({ error: error.message });
  }
});
app.put("/orders/:id/cancel", async (req, res) => {
    try {
        const orderId = req.params.id;

        if (!fs.existsSync(ordersFilePath)) {
            return res.status(404).json({
                success: false,
                message: "Orders file not found"
            });
        }

        let existingOrders = JSON.parse(
            fs.readFileSync(ordersFilePath, 'utf8') || '[]'
        );

        if (!Array.isArray(existingOrders)) {
            existingOrders = [];
        }

        // অর্ডার খুঁজে বের করা
        const orderIndex = existingOrders.findIndex(order =>
            String(order.id) === String(orderId) ||
            String(order.order_id) === String(orderId)
        );

        if (orderIndex === -1) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        const order = existingOrders[orderIndex];

        // আগে থেকেই Cancelled কিনা
        if (order.status === "Cancelled") {
            return res.status(400).json({
                success: false,
                message: "Order already cancelled"
            });
        }

        // Status পরিবর্তন
        order.status = "Cancelled";
        order.cancelled_at = new Date().toISOString();

        // JSON ফাইলে সেভ
        fs.writeFileSync(
            ordersFilePath,
            JSON.stringify(existingOrders, null, 2),
            'utf8'
        );

        res.status(200).json({
            success: true,
            message: "Order cancelled successfully",
            data: order
        });

    } catch (error) {
        console.log("Cancel Order Error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ==========================================
// 🎯 Admin Panel API Routes
// ==========================================
// 🎯 অন্যান্য ফাইল পাথ
//  const path = require('path'); // যদি আগে থেকে না থাকে
const affiliatesFilePath = path.join(__dirname, 'affiliates.json');
// 🎯 ১. অ্যাডমিন লগইন (পাসওয়ার্ড চেক)
// 🎯 অ্যাডমিন লগইন
app.post("/admin/login", (req, res) => {
  const { password } = req.body;
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123"; // 🎯 .env ফাইলে রাখাই ভালো

  if (password === ADMIN_PASSWORD) {
    res.status(200).json({ success: true, message: "Login successful" });
  } else {
    res.status(401).json({ success: false, message: "Invalid password" });
  }
});
// 🎯 ২. সব অর্ডার দেখা (অ্যাডমিন প্যানেলের জন্য)
app.get("/admin/orders", (req, res) => {
  try {
    if (!fs.existsSync(ordersFilePath)) {
      return res.status(200).json({ data: [] });
    }
    const fileContent = fs.readFileSync(ordersFilePath, 'utf8');
    const orders = fileContent ? JSON.parse(fileContent) : [];
    res.status(200).json({ data: orders });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 🎯 ৩. অর্ডারের স্ট্যাটাস আপডেট করা
app.patch("/admin/orders/:orderId", (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    if (!fs.existsSync(ordersFilePath)) {
      return res.status(404).json({ error: "No orders found" });
    }

    const fileContent = fs.readFileSync(ordersFilePath, 'utf8');
    let orders = fileContent ? JSON.parse(fileContent) : [];
    if (!Array.isArray(orders)) orders = [];

    const orderIndex = orders.findIndex(o => 
      String(o.order_id) === String(orderId) || String(o.id) === String(orderId)
    );

    if (orderIndex === -1) {
      return res.status(404).json({ error: "Order not found" });
    }

    const oldStatus = orders[orderIndex].status;
    orders[orderIndex].status = status;

    // 🎯 Delivered হলে অ্যাফিলিয়েট কমিশন আপডেট
    if (status === 'Delivered' && oldStatus !== 'Delivered' && orders[orderIndex].affiliate_ref) {
      try {
        let affiliates = [];
        if (fs.existsSync(affiliatesFilePath)) {
          const affContent = fs.readFileSync(affiliatesFilePath, 'utf8');
          affiliates = affContent ? JSON.parse(affContent) : [];
          if (!Array.isArray(affiliates)) affiliates = [];
        }

        const affIndex = affiliates.findIndex(
          a => a.referral_code === orders[orderIndex].affiliate_ref
        );

        if (affIndex > -1) {
          const affiliate = affiliates[affIndex];
          
          // 🎯 এই অর্ডারের কমিশন হিসাব
          let orderCommission = 0;
          if (Array.isArray(orders[orderIndex].items)) {
            orders[orderIndex].items.forEach(item => {
              const productLink = (affiliate.links || []).find(
                link => String(link.product_id) === String(item.id || item.product_id)
              );
              if (productLink) {
                const qty = Number(item.quantity) || 1;
                orderCommission += (Number(productLink.commission) || 0) * qty;
              }
            });
          }

          // 🎯 পেন্ডিং থেকে কমিয়ে ব্যালেন্সে যোগ
          affiliates[affIndex].pending_payment = Math.max(0, (affiliate.pending_payment || 0) - orderCommission);
          affiliates[affIndex].total_earnings = (affiliate.total_earnings || 0) + orderCommission;
          affiliates[affIndex].balance = (affiliate.balance || 0) + orderCommission;
          affiliates[affIndex].delivered_orders = (affiliate.delivered_orders || 0) + 1;

          fs.writeFileSync(affiliatesFilePath, JSON.stringify(affiliates, null, 2), 'utf8');
          console.log(`✅ Commission ৳${orderCommission} added to ${affiliate.referral_code}`);
        }
      } catch (affError) {
        console.log("Affiliate commission update error:", affError.message);
      }
    }

    // orders.json সেভ
    fs.writeFileSync(ordersFilePath, JSON.stringify(orders, null, 2), 'utf8');

    res.status(200).json({ success: true, order: orders[orderIndex] });

  } catch (error) {
    console.log("Order Status Update Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 🎯 অ্যাফিলিয়েট রেজিস্ট্রেশন API
app.post("/affiliate/register", (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required." });
    }

    let affiliates = [];
    if (fs.existsSync(affiliatesFilePath)) {
      const content = fs.readFileSync(affiliatesFilePath, 'utf8');
      affiliates = content ? JSON.parse(content) : [];
      if (!Array.isArray(affiliates)) affiliates = [];
    }

    // 🎯 ইমেইল চেক
    if (affiliates.find(a => a.email === email)) {
      return res.status(400).json({ error: "This email is already registered." });
    }

    const referralCode = 'AFF' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const token = 'TOK-' + Math.random().toString(36).substring(2, 20).toUpperCase();

    // 🎯 নতুন অ্যাফিলিয়েট অবজেক্ট
    const newAffiliate = {
      id: Date.now(),
      name,
      email,
      phone,
      password,
      referral_code: referralCode,
      
      // 🎯 প্রাথমিক ফিল্ড
      total_earnings: 0,
      pending_payment: 0,
      paid_amount: 0,
      balance: 0,             // 🆕
      
      // 🎯 অর্ডার কাউন্টার
      total_orders: 0,
      delivered_orders: 0,     // 🆕
      pending_orders: 0,       // 🆕
      cancelled_orders: 0,     // 🆕
      returned_orders: 0,      // 🆕
      
      // 🎯 লিংক ও পেমেন্ট
      links: [],               // 🆕
      withdrawals: [],         // 🆕
      
      created_at: new Date().toISOString(),
      status: 'active',
      session_token: token,
      token_expiry: Date.now() + (3 * 60 * 60 * 1000)
    };

    affiliates.push(newAffiliate);
    fs.writeFileSync(affiliatesFilePath, JSON.stringify(affiliates, null, 2), 'utf8');

    res.status(201).json({
      success: true,
      token: token,
      expiresAt: newAffiliate.token_expiry,
      affiliate: {
        id: newAffiliate.id,
        name: newAffiliate.name,
        email: newAffiliate.email,
        referral_code: newAffiliate.referral_code
      }
    });

  } catch (error) {
    console.log("Affiliate Registration Error:", error);
    res.status(500).json({ error: error.message });
  }
});
// 🎯 সার্ভারে রুট
// 🎯 ১. সব অ্যাফিলিয়েট দেখা (অ্যাডমিনের জন্য)
app.get("/admin/affiliates", (req, res) => {
  try {
    let affiliates = [];
    if (fs.existsSync(affiliatesFilePath)) {
      const content = fs.readFileSync(affiliatesFilePath, 'utf8');
      affiliates = content ? JSON.parse(content) : [];
      if (!Array.isArray(affiliates)) affiliates = [];
    }

    // পাসওয়ার্ড ও টোকেন বাদ দিয়ে পাঠান
    const safeAffiliates = affiliates.map(a => ({
      id: a.id,
      name: a.name,
      email: a.email,
      phone: a.phone,
      referral_code: a.referral_code,
      total_earnings: a.total_earnings || 0,
      pending_payment: a.pending_payment || 0,
      paid_amount: a.paid_amount || 0,
      balance: a.balance || 0,               // 🆕
      total_orders: a.total_orders || 0,
      delivered_orders: a.delivered_orders || 0, // 🆕
      pending_orders: a.pending_orders || 0,      // 🆕
      cancelled_orders: a.cancelled_orders || 0,  // 🆕
      returned_orders: a.returned_orders || 0,    // 🆕
      created_at: a.created_at,
      status: a.status
    }));

    res.json({ data: safeAffiliates });
  } catch (error) {
    console.log("Admin Affiliates Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 🎯 ২. সব পেমেন্ট রিকোয়েস্ট দেখা (অ্যাডমিনের জন্য)
app.get("/admin/payment-requests", (req, res) => {
  try {
    const paymentRequestsFilePath = path.join(__dirname, 'payment_requests.json');
    if (!fs.existsSync(paymentRequestsFilePath)) {
      return res.json({ data: [] });
    }
    let requests = JSON.parse(fs.readFileSync(paymentRequestsFilePath, 'utf8'));
    if (!Array.isArray(requests)) requests = [];
    res.json({ data: requests.slice().reverse() }); // 🎯 রিভার্স করে নতুন আগে
  } catch (error) {
    console.log("Payment Requests GET Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 🎯 ৩. পেমেন্ট রিকোয়েস্ট অ্যাপ্রুভ/রিজেক্ট (অ্যাডমিন)
app.patch("/admin/payment-requests/:id", (req, res) => {
  try {
    const requestId = parseInt(req.params.id);
    const { status } = req.body; // 'Approved' বা 'Rejected'

    const paymentRequestsFilePath = path.join(__dirname, 'payment_requests.json');
    
    // 🎯 payment_requests.json চেক
    if (!fs.existsSync(paymentRequestsFilePath)) {
      return res.status(404).json({ error: "No payment requests found" });
    }

    let requests = JSON.parse(fs.readFileSync(paymentRequestsFilePath, 'utf8'));
    if (!Array.isArray(requests)) requests = [];

    const reqIndex = requests.findIndex(r => r.id === requestId);
    if (reqIndex === -1) {
      return res.status(404).json({ error: "Request not found" });
    }

    const request = requests[reqIndex];

    // 🎯 আগে থেকেই প্রসেস করা হলে ব্লক
    if (request.status !== 'Pending') {
      return res.status(400).json({ error: "This request is already " + request.status });
    }

    // 🎯 affiliates.json লোড
    let affiliates = [];
    if (fs.existsSync(affiliatesFilePath)) {
      const affContent = fs.readFileSync(affiliatesFilePath, 'utf8');
      affiliates = affContent ? JSON.parse(affContent) : [];
      if (!Array.isArray(affiliates)) affiliates = [];
    }

    const affIndex = affiliates.findIndex(a => a.id === request.affiliate_id);

    if (affIndex > -1) {
      const affiliate = affiliates[affIndex];

      if (status === 'Approved') {
        // 🎯 paid_amount-এ যোগ
        affiliates[affIndex].paid_amount = (affiliate.paid_amount || 0) + request.amount;
        
        // 🎯 balance থেকে টাকা কাটা
        affiliates[affIndex].balance = Math.max(0, (affiliate.balance || 0) - request.amount);
        
        // 🎯 withdrawals অ্যারেতে যোগ (যাতে dashboard-এ paid_amount সঠিক হয়)
        if (!Array.isArray(affiliates[affIndex].withdrawals)) {
          affiliates[affIndex].withdrawals = [];
        }
        affiliates[affIndex].withdrawals.push({
          id: request.id,
          amount: request.amount,
          method: request.method,
          account_number: request.account_number,
          status: 'Approved',
          processed_at: new Date().toISOString()
        });

      } else if (status === 'Rejected') {
        // 🎯 Reject হলে pending_payment-এ ফেরত (balance অপরিবর্তিত)
        affiliates[affIndex].pending_payment = (affiliate.pending_payment || 0) + request.amount;
      }
    }

    // 🎯 রিকোয়েস্ট আপডেট
    requests[reqIndex].status = status;
    requests[reqIndex].processed_at = new Date().toISOString();

    // 🎯 সেভ
    fs.writeFileSync(paymentRequestsFilePath, JSON.stringify(requests, null, 2), 'utf8');
    if (affIndex > -1) {
      fs.writeFileSync(affiliatesFilePath, JSON.stringify(affiliates, null, 2), 'utf8');
    }

    res.json({ success: true, request: requests[reqIndex] });
  } catch (error) {
    console.log("Payment Request PATCH Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 🎯 ৪. অ্যাফিলিয়েটের পেমেন্ট হিস্ট্রি
app.get("/affiliate/payment-history", (req, res) => {
  try {
    const token = req.headers['x-affiliate-token'];
    if (!token) return res.status(401).json({ error: "Token missing" });

    // 🎯 affiliates.json চেক
    let affiliates = [];
    if (fs.existsSync(affiliatesFilePath)) {
      const affContent = fs.readFileSync(affiliatesFilePath, 'utf8');
      affiliates = affContent ? JSON.parse(affContent) : [];
      if (!Array.isArray(affiliates)) affiliates = [];
    }

    const affiliate = affiliates.find(a => a.session_token === token);
    if (!affiliate) return res.status(401).json({ error: "Invalid token" });
    if (Date.now() > affiliate.token_expiry) {
      return res.status(401).json({ error: "Session expired" });
    }

    // 🎯 payment_requests.json চেক
    const paymentRequestsFilePath = path.join(__dirname, 'payment_requests.json');
    let requests = [];
    if (fs.existsSync(paymentRequestsFilePath)) {
      const reqContent = fs.readFileSync(paymentRequestsFilePath, 'utf8');
      requests = reqContent ? JSON.parse(reqContent) : [];
      if (!Array.isArray(requests)) requests = [];
    }

    // 🎯 শুধু এই অ্যাফিলিয়েটের রিকোয়েস্ট (নতুন আগে)
    const myRequests = requests
      .filter(r => r.affiliate_id === affiliate.id)
      .slice()
      .reverse();

    res.json({
      success: true,
      history: myRequests,
      summary: {
        total_earnings: affiliate.total_earnings || 0,
        pending_payment: affiliate.pending_payment || 0,
        paid_amount: affiliate.paid_amount || 0,
        balance: affiliate.balance || 0
      }
    });

  } catch (error) {
    console.log("Payment History Error:", error);
    res.status(500).json({ error: error.message });
  }
});
// 🎯 টোকেন যাচাই
app.get("/affiliate/verify", (req, res) => {
  try {
    const token = req.headers['x-affiliate-token'];
    if (!token) return res.status(401).json({ error: "Token missing" });

    let affiliates = JSON.parse(fs.readFileSync(affiliatesFilePath, 'utf8'));
    const affiliate = affiliates.find(a => a.session_token === token);

    if (!affiliate) {
      return res.status(401).json({ error: "Invalid token" });
    }

    if (Date.now() > affiliate.token_expiry) {
      // 🎯 টোকেন এক্সপায়ার
      return res.status(401).json({ error: "Token expired" });
    }

    res.status(200).json({ success: true, affiliate });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// 🎯 অ্যাফিলিয়েট ড্যাশবোর্ড ডাটা
app.get("/affiliate/dashboard", (req, res) => {
    try {
        const token = req.headers['x-affiliate-token'];

        if (!token) {
            return res.status(401).json({ success: false, error: "Token missing" });
        }

        // ── Affiliate load (নিরাপদভাবে) ──
        let affiliates = [];
        if (fs.existsSync(affiliatesFilePath)) {
            const content = fs.readFileSync(affiliatesFilePath, 'utf8');
            affiliates = content ? JSON.parse(content) : [];
            if (!Array.isArray(affiliates)) affiliates = [];
        }

        // 🎯 সরাসরি ইনডেক্স বের করে আপডেট করার জন্য
        const affiliateIndex = affiliates.findIndex(a => a.session_token === token);

        if (affiliateIndex === -1) {
            return res.status(401).json({ success: false, error: "Invalid token" });
        }

        const affiliate = affiliates[affiliateIndex];

        if (Date.now() > affiliate.token_expiry) {
            return res.status(401).json({ success: false, error: "Session expired" });
        }

        // ── Orders load (নিরাপদভাবে) ──
        let orders = [];
        if (fs.existsSync(ordersFilePath)) {
            const content = fs.readFileSync(ordersFilePath, 'utf8');
            orders = content ? JSON.parse(content) : [];
            if (!Array.isArray(orders)) orders = [];
        }

        // ── এই Affiliate-এর অর্ডার ──
        const affiliateOrders = orders.filter(
            o => o.affiliate_ref === affiliate.referral_code
        );

        // ── Counters ──
        let totalOrders = 0, deliveredOrders = 0, pendingOrders = 0;
        let cancelledOrders = 0, returnedOrders = 0;
        let balance = 0, pendingPayment = 0;

        // ── Commission calculator ──
        function calculateCommission(order) {
            let commission = 0;
            if (!Array.isArray(order.items)) return 0;

            order.items.forEach(item => {
                // 🎯 item.id অথবা item.product_id দুটোই চেক করা হলো
                const itemId = item.id || item.product_id;
                const productLink = (affiliate.links || []).find(
                    link => String(link.product_id) === String(itemId)
                );
                if (productLink) {
                    const quantity = Number(item.quantity) || 1;
                    const itemCommission = Number(productLink.commission) || 0;
                    commission += itemCommission * quantity;
                }
            });
            return commission;
        }

        // ── প্রতিটি অর্ডার প্রসেস ──
        affiliateOrders.forEach(order => {
            const status = String(order.status || '').trim().toLowerCase();
            const commission = calculateCommission(order);

            if (status === 'cancelled') { cancelledOrders++; return; }
            if (status === 'returned') { returnedOrders++; return; }

            totalOrders++;

            if (status === 'delivered') {
                balance += commission;
                deliveredOrders++;
            } else {
                pendingPayment += commission;
                pendingOrders++;
            }
        });

        // ── Withdraw হিসাব ──
        const withdrawals = Array.isArray(affiliate.withdrawals) ? affiliate.withdrawals : [];

        // paid_amount = approve হওয়া withdraw গুলোর যোগফল
        const paidAmount = withdrawals
            .filter(w => String(w.status).toLowerCase() === 'approved')
            .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);

        // 🎯 Total Earnings = মোট আয় (Balance + Withdraw)
        const totalEarnings = balance + paidAmount;

        // ── 🎯 Affiliate ডেটা আপডেট (সরাসরি ইনডেক্সে) ──
        affiliates[affiliateIndex].total_earnings  = totalEarnings;
        affiliates[affiliateIndex].pending_payment = pendingPayment;
        affiliates[affiliateIndex].paid_amount     = paidAmount;
        affiliates[affiliateIndex].balance         = balance; // 🎯 balance সেভ
        affiliates[affiliateIndex].total_orders    = totalOrders;
        affiliates[affiliateIndex].delivered_orders = deliveredOrders;
        affiliates[affiliateIndex].pending_orders   = pendingOrders;
        affiliates[affiliateIndex].cancelled_orders = cancelledOrders;
        affiliates[affiliateIndex].returned_orders  = returnedOrders;

        // ── ফাইলে সেভ (utf8 সহ) ──
        fs.writeFileSync(affiliatesFilePath, JSON.stringify(affiliates, null, 2), 'utf8');

        // ── Response ──
        res.status(200).json({
            success: true,
            affiliate: {
                id: affiliate.id,
                name: affiliate.name,
                email: affiliate.email,
                phone: affiliate.phone,
                referral_code: affiliate.referral_code,

                total_earnings:   totalEarnings,
                pending_amount:   pendingPayment,
                balance:          balance,
                paid_amount:      paidAmount,

                total_orders:     totalOrders,
                delivered_orders: deliveredOrders,
                pending_orders:   pendingOrders,
                cancelled_orders: cancelledOrders,
                returned_orders:  returnedOrders
            },
            orders: affiliateOrders.slice(-10).reverse()
        });

    } catch (error) {
        console.log("Affiliate Dashboard Error:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});
// 🎯 ১. লিংক সেভ করা (অ্যাফিলিয়েটের ডাটার ভেতরে)
app.post("/affiliate/save-link", (req, res) => {
  try {
    const token = req.headers['x-affiliate-token'];
    if (!token) return res.status(401).json({ error: "Token missing" });

    // 🎯 নিরাপদে ফাইল পড়া
    let affiliates = [];
    if (fs.existsSync(affiliatesFilePath)) {
      const content = fs.readFileSync(affiliatesFilePath, 'utf8');
      affiliates = content ? JSON.parse(content) : [];
      if (!Array.isArray(affiliates)) affiliates = [];
    }

    const affiliateIndex = affiliates.findIndex(a => a.session_token === token);
    if (affiliateIndex === -1) {
      return res.status(401).json({ error: "Invalid token" });
    }

    const affiliate = affiliates[affiliateIndex];
    if (Date.now() > affiliate.token_expiry) {
      return res.status(401).json({ error: "Session expired" });
    }

    const { product_id, product_name, product_price, commission, affiliate_link } = req.body;
    if (!product_id || !affiliate_link) {
      return res.status(400).json({ error: "Missing data" });
    }

    // 🎯 links অ্যারে না থাকলে তৈরি
    if (!Array.isArray(affiliates[affiliateIndex].links)) {
      affiliates[affiliateIndex].links = [];
    }

    // 🎯 ডুপ্লিকেট লিংক চেক
    const existingIndex = affiliates[affiliateIndex].links.findIndex(
        l => String(l.product_id) === String(product_id)
    );

    if (existingIndex > -1) {
      return res.status(400).json({
          error: "Link for this product already exists!",
          link: affiliates[affiliateIndex].links[existingIndex]
      });
    }

    const newLink = {
      id: Date.now(),
      product_id: String(product_id), // 🎯 স্ট্রিং হিসেবে রাখা ভালো
      product_name: product_name || 'Unknown Product',
      product_price: Number(product_price) || 0,
      commission: Number(commission) || 0,
      affiliate_link,
      created_at: new Date().toISOString()
    };

    affiliates[affiliateIndex].links.push(newLink);

    // 🎯 utf8 সহ সেভ
    fs.writeFileSync(affiliatesFilePath, JSON.stringify(affiliates, null, 2), 'utf8');
    res.status(200).json({ success: true, link: newLink });

  } catch (error) {
    console.log("Save Link Error:", error);
    res.status(500).json({ error: error.message });
  }
});
// 🎯 ২. অ্যাফিলিয়েটের নিজের লিংকগুলো দেখা
// 🎯 অ্যাফিলিয়েটের নিজের লিংকগুলো দেখা
app.get("/affiliate/links", (req, res) => {
  try {
    const token = req.headers['x-affiliate-token'];
    if (!token) return res.status(401).json({ error: "Token missing" });

    let affiliates = [];
    if (fs.existsSync(affiliatesFilePath)) {
      const content = fs.readFileSync(affiliatesFilePath, 'utf8');
      affiliates = content ? JSON.parse(content) : [];
      if (!Array.isArray(affiliates)) affiliates = [];
    }

    const affiliate = affiliates.find(a => a.session_token === token);
    if (!affiliate) return res.status(401).json({ error: "Invalid token" });
    if (Date.now() > affiliate.token_expiry) {
      return res.status(401).json({ error: "Session expired" });
    }

    const myLinks = Array.isArray(affiliate.links) 
                    ? affiliate.links.slice().reverse() 
                    : [];

    res.status(200).json({ success: true, links: myLinks });
  } catch (error) {
    console.log("Get Links Error:", error);
    res.status(500).json({ error: error.message });
  }
});
// 🎯 ৩. লিংক ডিলিট
app.delete("/affiliate/link/:id", (req, res) => {
  try {
    const token = req.headers['x-affiliate-token'];
    if (!token) return res.status(401).json({ error: "Token missing" });

    const linkId = parseInt(req.params.id);
    if (isNaN(linkId)) {
      return res.status(400).json({ error: "Invalid link ID" });
    }

    let affiliates = [];
    if (fs.existsSync(affiliatesFilePath)) {
      const content = fs.readFileSync(affiliatesFilePath, 'utf8');
      affiliates = content ? JSON.parse(content) : [];
      if (!Array.isArray(affiliates)) affiliates = [];
    }

    const affiliateIndex = affiliates.findIndex(a => a.session_token === token);
    if (affiliateIndex === -1) {
      return res.status(401).json({ error: "Invalid session" });
    }

    if (!Array.isArray(affiliates[affiliateIndex].links)) {
      affiliates[affiliateIndex].links = [];
      return res.status(200).json({ success: true }); // কোনো লিংক নেই
    }

    const initialLength = affiliates[affiliateIndex].links.length;
    affiliates[affiliateIndex].links = affiliates[affiliateIndex].links.filter(
        l => Number(l.id) !== linkId
    );

    if (affiliates[affiliateIndex].links.length === initialLength) {
      return res.status(404).json({ error: "Link not found" });
    }

    fs.writeFileSync(affiliatesFilePath, JSON.stringify(affiliates, null, 2), 'utf8');
    res.status(200).json({ success: true });

  } catch (error) {
    console.log("Delete Link Error:", error);
    res.status(500).json({ error: error.message });
  }
});
// 🎯 পেমেন্ট রিকোয়েস্ট
app.post("/affiliate/request-payment", (req, res) => {
  try {
    const token = req.headers['x-affiliate-token'];
    if (!token) return res.status(401).json({ error: "Token missing" });

    // 🎯 নিরাপদে ফাইল পড়া
    let affiliates = [];
    if (fs.existsSync(affiliatesFilePath)) {
      const content = fs.readFileSync(affiliatesFilePath, 'utf8');
      affiliates = content ? JSON.parse(content) : [];
      if (!Array.isArray(affiliates)) affiliates = [];
    }

    const affiliateIndex = affiliates.findIndex(a => a.session_token === token);
    if (affiliateIndex === -1) {
      return res.status(401).json({ error: "Invalid token" });
    }

    const affiliate = affiliates[affiliateIndex];
    if (Date.now() > affiliate.token_expiry) {
      return res.status(401).json({ error: "Session expired" });
    }

    const { amount, method, account_number } = req.body;
    const reqAmount = Number(amount);

    // ── ভ্যালিডেশন ──
    if (!reqAmount || reqAmount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }
    if (reqAmount < 500) {
      return res.status(400).json({ error: "Minimum withdraw amount is ৳500" });
    }
    if (!account_number || !account_number.trim()) {
      return res.status(400).json({ error: "Account number is required" });
    }

    // 🎯 payment_requests.json লোড
    const paymentRequestsFilePath = path.join(__dirname, 'payment_requests.json');
    let requests = [];
    if (fs.existsSync(paymentRequestsFilePath)) {
      const content = fs.readFileSync(paymentRequestsFilePath, 'utf8');
      requests = content ? JSON.parse(content) : [];
      if (!Array.isArray(requests)) requests = [];
    }

    // 🎯 ইতিমধ্যে Pending রিকোয়েস্ট আছে কিনা চেক
    const pendingRequest = requests.find(
      r => r.affiliate_id === affiliate.id && r.status === 'Pending'
    );
    if (pendingRequest) {
      return res.status(400).json({ 
        error: `You already have a pending request of ৳${pendingRequest.amount}. Please wait for admin approval.` 
      });
    }

    // 🎯 balance থেকে চেক (total_earnings নয়)
    const currentBalance = Number(affiliate.balance) || 0;
    if (reqAmount > currentBalance) {
      return res.status(400).json({
        error: `Insufficient balance. Available: ৳${currentBalance}`
      });
    }

    // ── নতুন রিকোয়েস্ট তৈরি ──
    const newRequest = {
      id: Date.now(),
      affiliate_id: affiliate.id,
      affiliate_name: affiliate.name,
      affiliate_email: affiliate.email,
      referral_code: affiliate.referral_code,
      amount: reqAmount,
      method: method || 'bKash',
      account_number: account_number.trim(),
      status: 'Pending',
      requested_at: new Date().toISOString()
    };

    requests.push(newRequest);
    fs.writeFileSync(paymentRequestsFilePath, JSON.stringify(requests, null, 2), 'utf8');

    // 🎯 balance থেকে amount কেটে নিন (total_earnings নয়)
    affiliates[affiliateIndex].balance = currentBalance - reqAmount;
    
    // 🎯 pending_payment ট্র্যাক করতে চাইলে (ঐচ্ছিক)
    affiliates[affiliateIndex].pending_withdraw = 
      (Number(affiliate.pending_withdraw) || 0) + reqAmount;

    fs.writeFileSync(affiliatesFilePath, JSON.stringify(affiliates, null, 2), 'utf8');

    res.status(200).json({
      success: true,
      message: `Withdraw request of ৳${reqAmount} submitted successfully`,
      request: newRequest,
      new_balance: affiliates[affiliateIndex].balance
    });

  } catch (error) {
    console.log("Payment Request Error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.use(express.static(__dirname));
app.listen(3000);
