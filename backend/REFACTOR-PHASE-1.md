# المرحلة الأولى — إعادة هيكلة المشروع (Clean Architecture)

> **الحالة:** مكتملة وفي انتظار موافقتك قبل الانتقال للمرحلة الثانية (Reviews).
> **القاعدة المتبعة:** كل مسارات الـ API وأسماء الحقول وأشكال الـ Response ظلت كما هي.
> ما تغيّر فعليًا هو تنظيم الكود + إصلاح أخطاء كانت تمنع أجزاء كبيرة من المشروع من العمل أصلًا.

---

## 1) الهيكل الجديد

```
main.js                      ← تشغيل السيرفر محليًا
api/index.js                 ← نقطة الدخول لـ Vercel (serverless)
docs/                        ← Swagger (لم يُمس)
src/
├─ app.js                    ← بناء تطبيق Express (middlewares + routes + error handling)
├─ appRouter.js              ← shim للتوافق الخلفي فقط (deprecated)
├─ config/
│  ├─ env.js                 ← كل متغيرات البيئة في مكان واحد + تحذير عند نقصها
│  ├─ database.js            ← اتصال MongoDB (مع إعادة استخدام الاتصال في serverless)
│  └─ cloudinary.js
├─ middleware/
│  ├─ authentication.middleware.js
│  ├─ authorization.middleware.js
│  ├─ validation.middleware.js
│  ├─ upload.middleware.js   ← بديل utils/multer.js
│  └─ error.middleware.js    ← notFound + globalErrorHandler
├─ routes/index.js           ← تجميع كل الراوترات في مكان واحد
├─ shared/
│  ├─ appError.js            ← AppError مع status code
│  ├─ asyncHandler.js        ← بديل catchError (مع alias للتوافق)
│  ├─ baseRepository.js      ← CRUD مشترك لكل الـ Repositories
│  ├─ constants.js           ← أدوار المستخدم، حالات الأوردر، طرق الدفع…
│  ├─ services/              ← password / jwt / email / cloudStorage / invoice
│  └─ templates/             ← قوالب الإيميل HTML
└─ modules/
   ├─ auth/        (controller · service · repository · router · model · validation + token.model/token.repository)
   ├─ category/    (controller · service · repository · router · model · validation)
   ├─ subCategory/ (نفس التقسيم)
   ├─ brand/       (نفس التقسيم)
   ├─ product/     (نفس التقسيم)
   ├─ coupon/      (نفس التقسيم)
   ├─ cart/        (نفس التقسيم)
   └─ order/       (نفس التقسيم + order.payment.service.js لعزل Stripe)
```

**المحذوف:** `src/utils/` و `DB/` (تم نقل محتواهما إلى `shared/` و `config/` و `modules/auth/`).

---

## 2) مسؤولية كل طبقة

| الطبقة | مسؤوليتها | ممنوع عليها |
|---|---|---|
| **Router** | تعريف المسار + ترتيب الـ middlewares | أي منطق |
| **Controller** | قراءة `req` واستدعاء الـ Service وإرجاع `res` | استعلامات DB أو قواعد عمل |
| **Service** | كل الـ Business Logic + رمي `AppError` | لمس Mongoose مباشرة أو `req`/`res` |
| **Repository** | كل عمليات قاعدة البيانات | قواعد عمل أو رسائل خطأ للمستخدم |
| **Model** | الـ Schema والـ virtuals والـ methods | استدعاء خدمات خارجية |
| **Validation** | Joi schemas فقط | أي شيء آخر |

مثال عملي — الكنترولر أصبح بهذا الحجم:

```js
export const createCategory = asyncHandler(async (req, res) => {
    const category = await categoryService.createCategory({
        name: req.body.name,
        file: req.file,
        userId: req.user._id,
    });
    return res.status(201).json({ success: true, result: category });
});
```

---

## 3) مبادئ SOLID المطبقة

- **SRP:** كل ملف له مسؤولية واحدة (Stripe في `order.payment.service.js`، الفواتير في `invoice.service.js`، الإيميل في `email.service.js`).
- **OCP / DRY:** `BaseRepository` يوفّر CRUD مشترك، وكل Repository يرث ويضيف استعلاماته الخاصة فقط.
- **DIP:** الـ Services تتعامل مع الـ Repository كواجهة، فتغيير قاعدة البيانات لاحقًا لا يلمس منطق العمل.
- **LSP:** كل Repository يمكن استبداله بأي وريث آخر من `BaseRepository` دون كسر العقد.
- **ISP:** خدمات صغيرة مركّزة (`password.service`, `jwt.service`) بدل ملف utils عملاق.

---

## 4) الأخطاء التي كانت تكسر المشروع (تم إصلاحها)

### 🔴 أخطاء قاتلة (كانت تُعطّل الـ endpoint بالكامل)

| # | الموديول | المشكلة | الأثر |
|---|---|---|---|
| 1 | product | `export const Product = mongoose.model.Product \|\| ('ProductSchema', productSchema)` | **لم يكن يُنشئ موديل أصلًا** — كل endpoints المنتجات والسلة والأوردر تنهار |
| 2 | brand | مسارات POST/PATCH/DELETE بدون controller في نهاية السلسلة | الطلب يتعلق حتى timeout |
| 3 | cart | `GET /cart` بدون handler | الطلب يتعلق |
| 4 | category | `req.body.slugify(req.body.name)` في التحديث | TypeError دائمًا — التحديث لا يعمل نهائيًا |
| 5 | category | `category.remove()` محذوفة من Mongoose 7+ | الحذف ينهار |
| 6 | subCategory | الـ validation يطلب `username` والكنترولر يقرأ `name` | كل إنشاء/تعديل يفشل في الـ validation |
| 7 | subCategory | `SubCategory.findById(req.params.categoryId)` بدل `Category` | تحديث/حذف يرجع 404 دائمًا |
| 8 | product | `if (!req.file)` مع رفع بـ `.fields()` | "product Images is required" في كل مرة |
| 9 | product | `skip = limit * (page-1)` بدون `let/const` داخل ESM | ReferenceError عند أي pagination |
| 10 | order | `user = req.user` بدون تعريف + `fs` غير مستورد | ReferenceError داخل إنشاء الأوردر |
| 11 | order | `order.status === "shipped" \|\| 'delivered'` | شرط صحيح دائمًا ⇒ **إلغاء الأوردر مستحيل** |
| 12 | coupon | `Coupon.createdBy` على الموديل + `await Coupon.save()` | تحديث/حذف الكوبون ينهار |
| 13 | cart | `const { userId } = req.user` (الحقل الصحيح `_id`) | السلة تُبنى بمستخدم `undefined` |
| 14 | auth | `if (!user) return (new Error(...))` بدون `next` | الطلب يتعلق |
| 15 | email | `host:"localhost"` مع `service:"gmail"` | فشل إرسال كل الإيميلات |

### 🟠 أخطاء منطقية

| # | الموديول | المشكلة |
|---|---|---|
| 16 | product | `virtual('finalPrice', fn)` بدون `.get()` ⇒ السعر النهائي `undefined` ⇒ إجمالي السلة `NaN` |
| 17 | product | `fields.split('')` تقسّم حرفًا حرفًا بدل الفاصلة |
| 18 | product | `createBy: req.user` بدل `createdBy: req.user._id` + عدم حفظ `images` و `cloudFolder` |
| 19 | product | `deleteProduct` يستخدم متغير `cloudFolder` غير معرّف |
| 20 | product | `product.inStock()` مستخدمة في الأوردر وغير معرّفة في السكيما |
| 21 | cart | لا يوجد `return` بعد التحديث ⇒ إنشاء سلة جديدة في كل إضافة |
| 22 | cart | `splice` داخل `forEach` عند الحذف + `save()` بدون `await` + عدم تحديث `subTotal` |
| 23 | order | `createInvoice` ينفّذ `doc.end()` **قبل** الـ pipe ⇒ ملف PDF فارغ |
| 24 | order | `formatCurrency` ترجع متغير `pounds` غير معرّف + `invoice.subtotal` بدل `subTotal` |
| 25 | order | Stripe: `metedate` بدل `metadata`، و `quantity` داخل `price_data`، و `order.product` بدل `products` |
| 26 | order | `Cart.findOne({user})` والحقل الحقيقي `userId` (نفس الخطأ في `clearCart`) |
| 27 | order | `virtual('finalPrice')` يعطي `NaN` عند عدم وجود كوبون |
| 28 | auth | `resetPassword` يبحث بالكود فقط دون ربطه بالإيميل، ويعيد حفظ الكود بعد حذفه |
| 29 | auth | إبطال التوكينات عبر `forEach(async…)` بدون انتظار ⇒ توكينات قديمة قد تبقى صالحة |
| 30 | auth | `confirmEmail` لا يحذف `activationCode` (الـ `$unset` كان في موضع الـ options الخطأ) |
| 31 | coupon | `discount: max(1)` يرفض أي خصم غير 1٪ |
| 32 | brand | تعارض كامل بين الموديل والكنترولر في أسماء حقول الصورة + `slug` مفقود |

### 🟡 كود مكرر / ميت (تم حذفه)

- `cart.validation.js` كان نسخة مكررة من schemas الكوبون ولا يستخدمها أي مسار.
- استعلام `User.find({ isConfirmed: { $exists: true } })` في `register` بلا أي استخدام.
- كتل CORS و multer و search/select/sort المعلّقة بالكامل.
- التبعية `strip` (خطأ إملائي قديم لـ `stripe`) — أُزيلت من `package.json`.
- `utils/catchError.js` صار `shared/asyncHandler.js` مع الحفاظ على تصدير `catchError` كـ alias.

---

## 5) تغييرات مقصودة في السلوك (تحتاج موافقتك)

| التغيير | السبب | إمكانية التراجع |
|---|---|---|
| `POST /auth/register` لم يعد يرجع `password` (الهاش) و `activationCode` داخل الـ JSON | تسريب أمني | احذف الحقول من `PRIVATE_USER_FIELDS` |
| أخطاء الـ API صارت موحّدة `{ success:false, message, stack }` — سابقًا "User already exists" كانت ترجع `{ message }` فقط | توحيد الشكل | تعديل بسيط في `error.middleware.js` |
| `stack` يظهر فقط عند `NODE_ENV !== "production"` | عدم تسريب مسارات السيرفر في الإنتاج | نفس الملف |
| أكواد حالة أدق للأخطاء (401 للتوكن، 403 للصلاحيات، 404/409 بدل 500) | كانت كلها 500 بسبب تمرير `cause` خارج الـ Error | — |
| إلغاء الأوردر يتطلب أن تكون **مالك الأوردر أو admin** | كان أي مستخدم يلغي أوردر أي شخص (IDOR) | حذف الشرط من `cancelOrder` |
| `subCategory` صار يقبل `name` بدل `username` | الحقل القديم كان يمنع نجاح أي طلب | — |
| `coupon.discount` صار 1–100 | كان `max(1)` | — |
| رفع صور المنتج يقبل `subImages` و `subdefaultImage` معًا | الراوتر والكنترولر كانا مختلفين | — |
| الفاتورة تُكتب في مجلد النظام المؤقت بدل `invoiceTemp/` | المجلد غير موجود + نظام ملفات Vercel للقراءة فقط | `buildInvoicePath` في `order.service.js` |
| `GET /cart` صار يعمل ويرجع `{ success, result }` | كان يعلّق الطلب | — |
| حقل `brandId` في موديل Brand صار `categoryId` | كان يشير إلى Category ولم يُكتب فيه أي بيانات من الكود | — |

---

## 6) ما لم يتغيّر إطلاقًا ✅

كل هذه المسارات تعمل بنفس الـ method والـ path وأسماء الحقول وشكل الاستجابة:

```
POST   /auth/register              PATCH  /auth/forgetPassword
GET    /auth/confirmEmail/:code    PATCH  /auth/resetPassword
POST   /auth/login

POST   /category/createCategory    PATCH  /category/:categoryId
DELETE /category/:categoryId       GET    /category

POST   /subCategory  ·  /category/:categoryId/subCategory
PATCH  /:subCategoryId  ·  DELETE /:subCategoryId  ·  GET /subCategory

POST   /brand/createBrand   PATCH /brand/:brandId
DELETE /brand/:brandId      GET   /brand

POST   /product   DELETE /product/:productId
GET    /product   GET /product/category/:categoryId   GET /product/single/:productId

POST   /coupon    PATCH /coupon/:code   DELETE /coupon/:code   GET /coupon
POST   /cart      DELETE /cart          GET /cart
POST   /order     PATCH /order/:orderId
GET    /          GET /swagger-docs
```

أسماء متغيرات البيئة لم تتغيّر (`CONNECTED_WITH_DB`, `SECRET_KEY`, `BEARER_TOKEN`, `SALT_ROUNDS`, `CLOUD_NAME`…)، وأُضيفت متغيرات **اختيارية** لها قيم افتراضية مطابقة للسلوك القديم — راجع `.env.example`.

---

## 7) ما تم التحقق منه فعليًا

- ✅ فحص صياغة (`node --check`) لكل ملفات الـ 83 JS — كلها سليمة.
- ✅ فحص آلي لكل مسارات الاستيراد النسبية — لا يوجد استيراد مكسور.
- ✅ فحص عدم وجود أي إشارة متبقية للملفات المحذوفة.
- ⚠️ **لم أستطع تشغيل `npm install` أو تشغيل السيرفر** لأن بيئة التنفيذ عندي بدون إنترنت. فضلاً شغّل عندك:

```bash
npm install
npm run dev
```

---

## 8) مقترحات للمرحلة الثانية (Reviews + وحدات E-commerce احترافية)

**المطلوب منك أصلًا:** Reviews (rating 1–5 + comment) مع `averageRating` و `totalReviews` تلقائيًا.

**وحدات مقترحة أراها مناسبة لبنية المشروع الحالية** (أنفّذها فقط بعد موافقتك، ويمكن اختيار جزء منها):

| الوحدة | القيمة | الأولوية |
|---|---|---|
| **Review** | التقييمات + متوسط تلقائي + منع تكرار تقييم نفس المستخدم | مطلوبة |
| **User / Profile** | تعديل البيانات، الصورة، تغيير كلمة المرور، حذف الحساب | عالية (لا توجد حاليًا) |
| **Wishlist** | قائمة المفضلة | عالية |
| **Order history** | `GET /order` للمستخدم + `GET /order/:id` (غير موجودة حاليًا) | عالية |
| **Stripe Webhook** | تأكيد الدفع فعليًا (المسار مستثنى من JSON parser لكنه غير موجود) | عالية |
| **Address book** | عناوين متعددة بدل عنوان نصي واحد | متوسطة |
| **Search & Filters** | بحث بالاسم/الوصف + فلترة بالسعر والتقييم | متوسطة |
| **Coupon usage limits** | حد استخدام + مستخدمون مخصصون | متوسطة |
| **Rate limiting + Helmet + CORS** | حماية أساسية غائبة تمامًا | عالية |
| **Testing (Jest + Supertest)** | لا توجد اختبارات إطلاقًا | متوسطة |

---

## 9) الخطوة التالية

راجع الملفات، وقول لي:

1. **موافق** على المرحلة الأولى كما هي؟
2. هل تريد التراجع عن أي بند من جدول "تغييرات مقصودة" (قسم 5)؟
3. أي وحدات من جدول القسم 8 أضيفها مع الـ Reviews في المرحلة الثانية؟
