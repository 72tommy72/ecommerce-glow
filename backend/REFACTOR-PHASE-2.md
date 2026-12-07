# المرحلة الثانية — Reviews + تجهيز الـ API للفرونت (React)

> **الحالة:** مكتملة وفي انتظار موافقتك قبل المرحلة الثالثة (Passport / OAuth).
> **القاعدة:** كل اللي اتعمل **إضافات**؛ مفيش endpoint قديم اتغيّر مساره أو أسماء حقوله.

---

## أولًا: نظام الـ Reviews

### الموديول الجديد `src/modules/review/`

نفس تقسيم باقي الموديولات بالظبط:

```
review.model.js       review.repository.js    review.service.js
review.controller.js  review.router.js        review.validation.js
```

### الـ Endpoints

| Method | Route | الصلاحية |
|---|---|---|
| `GET` | `/product/:productId/review` | عام (مع pagination) |
| `POST` | `/product/:productId/review` | أي مستخدم مسجّل |
| `PATCH` | `/product/:productId/review/:reviewId` | صاحب الريفيو فقط |
| `DELETE` | `/product/:productId/review/:reviewId` | صاحب الريفيو أو الأدمن |

### الشكل

```js
{
  productId, userId,
  rating: 1..5,            // integer، إجباري
  comment: String,         // اختياري، حد أقصى 500 حرف
  isVerifiedPurchase: Bool // بيتحسب أوتوماتيك
}
```

### القرارات المهمة

1. **ريفيو واحد لكل مستخدم لكل منتج** — عبر `unique index` مركّب على `{productId, userId}`. التكرار بيرجّع `409` برسالة واضحة، والـ index بيحمي حتى لو حصل race condition من طلبين في نفس اللحظة.

2. **متوسط التقييم بيتحسب بالـ aggregation مش بالتراكم** — بعد أي إنشاء/تعديل/حذف بننادي `syncProductRating` اللي بتعمل `$group` بـ `$avg` و `$sum` وتكتب النتيجة على المنتج:

   ```js
   averageRating: 4.3,   // مقرّبة لخانة عشرية واحدة
   totalReviews: 17
   ```

   ليه كده؟ لأن الطريقة التانية (زيادة/نقصان عداد يدوي) بتنحرف عن الحقيقة مع أول خطأ أو عملية فاشلة، والحل ده بيعيد الحساب من المصدر في كل مرة فمستحيل يتلخبط.

3. **`isVerifiedPurchase`** — بنتأكد إن المستخدم فعلًا طلب المنتج ده قبل كده (وإن الطلب مش ملغي أو مسترجع)، زي شارة "Verified Purchase" في أمازون. التقييم مسموح للكل زي ما طلبت، بس الشارة بتفرّق.

4. **حذف المنتج بيحذف ريفيوهاته** — عشان ماتفضلش ريفيوهات يتيمة تشير لمنتج مش موجود.

5. **صفحة المنتج بترجّع آخر ٥ ريفيوهات** جاهزة مع بيانات صاحب كل ريفيو (`userName` + `profileImage`) من غير طلب إضافي.

---

## ثانيًا: تجهيز الـ API للفرونت

### 🔴 الحاجات اللي كانت هتوقفك من أول طلب

| # | المشكلة | الحل |
|---|---|---|
| 1 | **مفيش CORS** — المتصفح كان هيرفض أول `fetch` | `src/middleware/cors.middleware.js` — مكتوب يدوي **من غير مكتبة**، بيتحكم فيه `ALLOWED_ORIGINS`، وبيرد على الـ `OPTIONS` بـ 204 قبل ما توصل للـ 404 |
| 2 | **هيدر التوكن غير قياسي** | بقى يقبل `Authorization: Bearer <jwt>` **و** الشكل القديم `token: <prefix><jwt>` — الاتنين شغالين |
| 3 | **مفيش `/auth/me`** — بعد أي refresh مكنتش تعرف اليوزر مين | `GET /auth/me` بيرجّع بيانات المستخدم (من غير الباسورد) ودوره |
| 4 | **`GET /cart` بيرجّع 404** لليوزر الجديد | بقى يرجّع سلة فاضية `{products: [], subTotal: 0}` |
| 5 | **مفيش صفحة "طلباتي"** | `GET /order` و `GET /order/:orderId` (المالك أو الأدمن) |

### 🟠 حاجات كانت هتوجعك وانت بتبني الصفحات

| البند | قبل | بعد |
|---|---|---|
| **Pagination** | صفحة فيها منتجين وخلاص، بلا أي عدّاد | `meta: { page, pageSize, total, totalPages }` + دعم `?limit=` |
| **حجم الصفحة** | ثابت 2 | افتراضي من `.env` (خليتها 12) وبحد أقصى 100 من العميل |
| **`finalPrice`** | محسوب داخليًا بس ومش بيظهر في الـ JSON | بيظهر في كل response للمنتج |
| **البحث والفلترة** | مفيش | `keyword` (اسم/وصف) · `minPrice` · `maxPrice` · `minRating` + أي حقل من السكيما |
| **Stripe redirect** | `http://success.com` (placeholder) | مشتق من `FRONTEND_URL` تلقائيًا |
| **Swagger** | ٦ ملفات بتستخدم نفس المفتاح `'/'` فبتمسح بعض ⇒ التوثيق ناقص وغلط | كل مسار بقى كامل ومميز + دمج عميق يسمح لملفين يوصفوا نفس المسار بميثودز مختلفة |

### 📄 دليل جاهز

ملف **`FRONTEND-GUIDE.md`** فيه:
- جدول بمكان الداتا في كل endpoint (لأن المفاتيح القديمة غير موحّدة: `message` / `result` / `results` / `products` / `brands`)
- ملف `api.js` كامل جاهز للنسخ في مشروع React، بيتعامل مع الاختلافات دي كلها ويطبّق دالة `unwrap` واحدة
- أمثلة على الفلترة، رفع الصور بـ FormData، والدفع

---

## ملخص التغييرات على الملفات

**جديد (10 ملفات):**
```
src/modules/review/*        (6 ملفات)
src/middleware/cors.middleware.js
docs/review.docs.js
docs/phase2.docs.js
FRONTEND-GUIDE.md
```

**اتعدّل:**
```
src/config/env.js           + CORS, FRONTEND_URL, أحجام الصفحات
src/app.js                  + تركيب الـ CORS قبل الراوترات
src/middleware/authentication.middleware.js   + دعم Authorization: Bearer
src/modules/product/*       + averageRating/totalReviews, فلاتر, meta, virtuals في الـ JSON
src/modules/auth/*          + GET /auth/me
src/modules/cart/*          سلة فاضية بدل 404
src/modules/order/*         + GET /order و GET /order/:orderId
docs/*.docs.js              إصلاح تعارض المسارات
.env.example                المتغيرات الجديدة
```

---

## ⚠️ خطوة مطلوبة منك

الحقول الجديدة (`averageRating`, `totalReviews`) قيمتها الافتراضية صفر، فالمنتجات القديمة في قاعدة البيانات هتظهر بتقييم صفر لحد أول ريفيو. لو عايز تضبطهم فورًا:

```js
// شغّلها مرة واحدة في mongosh
db.products.updateMany(
  { averageRating: { $exists: false } },
  { $set: { averageRating: 0, totalReviews: 0 } }
);
```

مش إجباري — Mongoose بيتعامل مع الحقل الناقص كأنه صفر عند القراءة.

---

## تنبيه بسيط

`GET /product/single/:id` بقى يرجّع `finalPrice` و `id` (نسخة من `_id`) و `reviews` كحقول إضافية داخل المنتج. **إضافة مش حذف** — أي كود قديم بيقرأ `_id` و `price` شغال زي ما هو.

---

## المرحلة التالية

المرحلة الثالثة زي ما اتفقنا: **Passport.js** مع Google و Facebook و X (Twitter).

نقطتين محتاج قرارك فيهم قبل ما أبدأ:

1. **الباكدچات:** المرحلة دي **محتاجة `npm install`** (`passport`, `passport-google-oauth20`, `passport-facebook`, `passport-twitter`) — مش زي المرحلتين اللي فاتوا. بيئتي من غير إنترنت فمش هقدر أجربها، هكتب الكود وتتأكد إنت.

2. **طريقة الرجوع للفرونت:** بعد نجاح تسجيل الدخول بجوجل، الباك إند يرجّع المستخدم على `FRONTEND_URL/auth/callback?token=...` — ده الأنسب لـ React SPA. موافق ولا تفضّل حاجة تانية (مثلًا cookie)؟
