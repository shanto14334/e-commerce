const express = require("express");
const cors = require("cors");
const fs = require('fs');
const path = require('path');
const API_KEY = "6Na4xhFqj5KYARNMybPyPLrFSRA2vJgW";
const SECRET_KEY = "AYXhVNFkcaQDa0IASayq8A35TG6tcPm3pwqTwYY5OJ6geNnwc4FKrAPyJ1Jn4ZW7";
// 🌐 গ্লোবাল ক্যাশ ভেরিয়েবল
// 🎯 অর্ডার সেভ করার ফাইলের পাথ
const ordersFilePath = path.join(__dirname, 'orders.json');
const app = express();
// 👇 এই লাইনটি অবশ্যই থাকতে হবে
app.use(express.json()); 
app.use(cors());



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
        const name = product.name || "KankritGadgets Product";

        const description = product.description
            ? product.description
                .replace(/<[^>]*>/g, "")
                .replace(/\s+/g, " ")
                .trim()
                .substring(0, 300)
            : "KankritGadgets - আপনার বিশ্বস্ত অনলাইন শপ";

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
<title>${escapeHTML(name)} - KankritGadgets</title>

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
                    "name": "KankritGadgets"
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
    
// 🎯 স্ট্যাটিক ফাইল সার্ভ করা (এটি জরুরি)
app.use(express.static(__dirname));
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

// 🎯 ১. অ্যাডমিন লগইন (পাসওয়ার্ড চেক)
app.post("/admin/login", (req, res) => {
  const { password } = req.body;
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123"; // 🎯 আপনার পাসওয়ার্ড এখানে দিন (বা .env ফাইলে রাখুন)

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

    const orderIndex = orders.findIndex(o => o.order_id === orderId);
    if (orderIndex === -1) {
      return res.status(404).json({ error: "Order not found" });
    }

    orders[orderIndex].status = status; // 🎯 স্ট্যাটাস আপডেট
    fs.writeFileSync(ordersFilePath, JSON.stringify(orders, null, 2), 'utf8');

    res.status(200).json({ success: true, order: orders[orderIndex] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(3000);
