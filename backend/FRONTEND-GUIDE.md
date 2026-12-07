# دليل ربط الفرونت (React) بالـ API

---

## 1) الإعداد

في ملف `.env` بتاع الباك إند:

```env
FRONTEND_URL=http://localhost:5173
ALLOWED_ORIGINS=http://localhost:5173
```

وفي مشروع React (`.env`):

```env
VITE_API_URL=http://localhost:3000
```

الـ CORS بقى مفعّل ومكتوب بإيدنا في `src/middleware/cors.middleware.js` — من غير مكتبة إضافية، فمش محتاج `npm install` جديد.

---

## 2) التوكن

الـ API دلوقتي بيقبل **الشكلين**:

```js
// الشكل القديم (لسه شغال)
headers: { token: `${import.meta.env.VITE_BEARER}${jwt}` }   // مثال: "Bearer__eyJhbGci..."

// الشكل القياسي (الأسهل مع React)
headers: { Authorization: `Bearer ${jwt}` }
```

استخدم القياسي في الفرونت الجديد.

**دورة الحياة:** `POST /auth/login` → التوكن راجع في `message` → خزّنه → مع كل refresh نادِ `GET /auth/me` عشان ترجّع بيانات اليوزر ودوره (`role`) وتعرف تظهر صفحات الأدمن ولا لأ.

---

## 3) أشكال الاستجابة (مهم)

الـ endpoints القديمة ليها مفاتيح غير موحّدة (سِبناها زي ما هي عشان ماتكسرش حاجة)، والجديدة كلها موحّدة على `data`:

| Endpoint | مكان الداتا |
|---|---|
| `POST /auth/login` | `message` ← التوكن نفسه |
| `GET /auth/me` | `data` |
| `GET /product` | `message` + `meta` |
| `GET /product/single/:id` | `message` |
| `GET /product/category/:id` | `products` |
| `GET /category` | `result` |
| `GET /subCategory` | `result` |
| `GET /brand` | `brands` |
| `GET /coupon` | `results` |
| `GET /cart` | `result` |
| `POST /cart` · `DELETE /cart` | `message` |
| `GET /order` · `GET /order/:id` | `data` |
| `GET /product/:id/review` | `data` + `meta` |
| **أي خطأ** | `{ success:false, message }` |

الـ wrapper اللي تحت بيتعامل مع ده كله.

---

## 4) ملف `src/lib/api.js` جاهز

```js
const BASE_URL = import.meta.env.VITE_API_URL;

const getToken = () => localStorage.getItem("token");

async function request(path, { method = "GET", body, isFormData = false } = {}) {
  const headers = {};
  const token = getToken();

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isFormData) headers["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok || json.success === false) {
    throw new Error(json.message || "Something went wrong");
  }

  return json;
}

// يرجّع الداتا من أي مفتاح مهما كان اسمه
const unwrap = (json) =>
  json.data ?? json.result ?? json.results ?? json.products ?? json.brands ?? json.message;

export const api = {
  // ---------- auth ----------
  register: (b) => request("/auth/register", { method: "POST", body: b }),
  login: async (b) => {
    const json = await request("/auth/login", { method: "POST", body: b });
    localStorage.setItem("token", json.message); // التوكن راجع في message
    return json.message;
  },
  logout: () => localStorage.removeItem("token"),
  me: async () => unwrap(await request("/auth/me")),

  // ---------- catalogue ----------
  products: async (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    const json = await request(`/product${qs ? `?${qs}` : ""}`);
    return { items: unwrap(json), meta: json.meta };
  },
  product: async (id) => unwrap(await request(`/product/single/${id}`)),
  categories: async () => unwrap(await request("/category")),
  brands: async () => unwrap(await request("/brand")),

  // ---------- reviews ----------
  reviews: async (productId, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    const json = await request(`/product/${productId}/review${qs ? `?${qs}` : ""}`);
    return { items: unwrap(json), meta: json.meta };
  },
  addReview: (productId, body) =>
    request(`/product/${productId}/review`, { method: "POST", body }),
  updateReview: (productId, reviewId, body) =>
    request(`/product/${productId}/review/${reviewId}`, { method: "PATCH", body }),
  deleteReview: (productId, reviewId) =>
    request(`/product/${productId}/review/${reviewId}`, { method: "DELETE" }),

  // ---------- cart ----------
  cart: async () => unwrap(await request("/cart")),
  addToCart: (body) => request("/cart", { method: "POST", body }),
  removeFromCart: (productId) =>
    request("/cart", { method: "DELETE", body: { productId } }),

  // ---------- orders ----------
  orders: async () => unwrap(await request("/order")),
  order: async (id) => unwrap(await request(`/order/${id}`)),
  createOrder: (body) => request("/order", { method: "POST", body }),
  cancelOrder: (id) => request(`/order/${id}`, { method: "PATCH" }),
};
```

---

## 5) أمثلة سريعة

**قايمة المنتجات مع فلترة وبحث:**

```js
const { items, meta } = await api.products({
  page: 1,
  limit: 12,
  keyword: "iphone",
  minPrice: 500,
  maxPrice: 5000,
  minRating: 4,
  sort: "-createdAt",
});
// meta = { page, pageSize, total, totalPages }
```

**صفحة المنتج:** الـ response بيرجّع `finalPrice` (السعر بعد الخصم) و `averageRating` و `totalReviews` و آخر ٥ ريفيوهات جاهزين — من غير أي حساب في الفرونت.

**رفع منتج (أدمن):**

```js
const fd = new FormData();
fd.append("name", "iPhone 15");
fd.append("price", 999);
fd.append("availableItems", 10);
fd.append("defaultImage", file);
subFiles.forEach((f) => fd.append("subImages", f));

await request("/product", { method: "POST", body: fd, isFormData: true });
```

⚠️ متحطّش `Content-Type` يدوي مع `FormData` — المتصفح بيحطه لوحده مع الـ boundary.

**إضافة ريفيو:**

```js
await api.addReview(productId, { rating: 5, comment: "منتج ممتاز" });
// لو اليوزر قيّم المنتج قبل كده هيرجع 409
```

---

## 6) الدفع بـ Stripe

`POST /order` بـ `payment: "visa"` بيرجّع:

```json
{ "success": true, "results": "https://checkout.stripe.com/..." }
```

اعمل `window.location.href = results`. وبعد الدفع Stripe هيرجّع المستخدم على `FRONTEND_URL/order/success` أو `/order/cancel` — اعمل الصفحتين دول في الـ router بتاعك.

> ملاحظة: لسه مفيش webhook يأكد الدفع فعليًا. المسار مستثنى من الـ JSON parser وجاهز، بس الـ handler نفسه لسه مكتوبش — مقترح للمرحلة الجاية.

---

## 7) حاجات خد بالك منها

- **تأكيد الإيميل إجباري** — اليوزر مش هيقدر يعمل login غير بعد ما يفتح لينك التفعيل (بيرجّع 403). في التطوير شوف اللينك في اللوج أو فعّل يدويًا من قاعدة البيانات.
- **الأدمن** — مفيش endpoint بيعمل ترقية ليوزر لأدمن؛ لازم تغيّر `role` يدويًا في MongoDB أول مرة.
- **رفع الصور** بيروح على Cloudinary مباشرة، فالـ URLs الراجعة جاهزة للاستخدام في `<img src>`.
- **الـ Swagger** على `http://localhost:3000/swagger-docs` بقى صحيح ومفهوش تعارض في المسارات.

---

## 8) لوحة التحكم (Admin)

كل المسارات دي محتاجة يوزر بـ `role: "admin"` — استخدم `npm run create-admin your@email.com` مرة واحدة.

| الشاشة | الـ Endpoints |
|---|---|
| الداشبورد | `GET /admin/stats?days=30` |
| جدول المنتجات | `GET /product` · `DELETE /product/:id` |
| فورم منتج | `POST /product` · `PATCH /product/:id` |
| جدول الطلبات | `GET /order/all?page&limit&status&isPaid` · `PATCH /order/:id/status` |
| الأقسام والبراندات | `POST/PATCH/DELETE` على `/category` · `/subCategory` · `/brand` |
| الكوبونات | `GET/POST/PATCH/DELETE /coupon` |
| المستخدمين | `GET /user?page&limit` · `PATCH /user/:userId/role` |
| التقييمات | `GET /product/:id/review` · `DELETE /product/:id/review/:reviewId` |

**شكل رد `GET /admin/stats`** — مصمّم عشان يغذّي شاشة الداشبورد كلها من نداء واحد:

```json
{
  "success": true,
  "data": {
    "totals":  { "revenue": 18450.5, "orders": 132, "products": 48, "users": 260, "reviews": 91 },
    "ordersByStatus": { "placed": 12, "shipped": 8, "delivered": 105, "canceled": 7 },
    "revenueSeries": [ { "date": "2026-07-04", "revenue": 1250.0, "orders": 9 } ],
    "topProducts":   [ { "_id": "...", "name": "iPhone 15", "soldItems": 31, "price": 999 } ],
    "recentOrders":  [ { "_id": "...", "user": { "userName": "ali", "email": "..." }, "price": 720 } ]
  }
}
```

`revenueSeries` جاهزة للـ line chart، و `totals` للكروت الأربعة، و `recentOrders` لقائمة آخر الطلبات.

**إضافات `api.js`:**

```js
export const adminApi = {
  stats: async (days = 30) => unwrap(await request(`/admin/stats?days=${days}`)),

  orders: async (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    const json = await request(`/order/all${qs ? `?${qs}` : ""}`);
    return { items: unwrap(json), meta: json.meta };
  },
  setOrderStatus: (id, status) =>
    request(`/order/${id}/status`, { method: "PATCH", body: { status } }),

  updateProduct: (id, formData) =>
    request(`/product/${id}`, { method: "PATCH", body: formData, isFormData: true }),

  users: async (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    const json = await request(`/user${qs ? `?${qs}` : ""}`);
    return { items: unwrap(json), meta: json.meta };
  },
  setUserRole: (userId, role) =>
    request(`/user/${userId}/role`, { method: "PATCH", body: { role } }),
};
```

**قواعد تغيير حالة الطلب:**
- الانتقال إلى `canceled` أو `refunded` **بيرجّع الكمية للمخزون تلقائيًا**.
- الطلب الملغي أو المسترجع مبقاش يقدر يتغيّر — بيرجّع `400`.
- محاولة تحويله لنفس الحالة الحالية → `400`.

**تعديل المنتج:** كل الحقول اختيارية. لو بعت صور، بتستبدل القديمة **وتمسحها من Cloudinary**. لو مبعتش، الصور القديمة بتفضل.
