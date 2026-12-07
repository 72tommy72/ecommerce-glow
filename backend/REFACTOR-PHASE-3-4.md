# المرحلة الثالثة والرابعة — Passport + إغلاق كل النواقص

> **الحالة:** الباك إند خلص بالكامل وجاهز للفرونت.
> الملف ده بيغطي المرحلة التالتة (Social login) والمرحلة الرابعة (النواقص + الوحدات المكمّلة).

---

## المرحلة الثالثة — تسجيل الدخول بالسوشيال

### المسارات

```
GET /auth/google      →  GET /auth/google/callback
GET /auth/facebook    →  GET /auth/facebook/callback
GET /auth/twitter     →  GET /auth/twitter/callback
```

دي مسارات **redirect للمتصفح مش fetch** — في React اعملها `window.location.href = "http://localhost:3000/auth/google"`.

بعد نجاح الدخول الباك إند بيوجّه المستخدم على:

```
FRONTEND_URL/auth/callback?token=<jwt>
```

وفي حالة الفشل: `FRONTEND_URL/auth/callback?error=oauth_failed`

يعني صفحة `/auth/callback` في React مهمتها تقرأ الـ `token` من الـ query، تخزّنه، وتنادي `/auth/me`.

### قرارات التصميم

**1. تحميل ديناميكي — السيرفر مش هيقع لو الباكدچات مش متسطبة**

ده كان مهم لأني مش قادر أعمل `npm install` أعنّدي. الاستراتيجيات بتتحمّل بـ `dynamic import` جوه `try/catch`:

- لو الباكدچ مش موجود → تحذير في الكونسول والمزوّد بيتخطّى، والسيرفر بيكمل شغل عادي.
- لو المزوّد مالوش مفاتيح في `.env` → مش بيتسجّل أصلًا.
- لو حد ناداه وهو مش مفعّل → `501` برسالة واضحة بدل ما ينهار.

يعني تقدر تشغّل المشروع دلوقتي حالًا من غير ما تسطّب حاجة، وتفعّل السوشيال لما تجهّز المفاتيح.

**2. ربط الحسابات بالإيميل**

لو يوزر مسجّل بإيميل عادي وبعدين دخل بجوجل بنفس الإيميل → **بنربط المزوّد بحسابه القديم** مش بننشئ حساب تاني. الحقل الجديد:

```js
providers: [{ name: "google", id: "10752..." }]
```

**3. الباسورد بقى اختياري** — لكن بشرط: مطلوب فقط لو الحساب مالوش أي مزوّد سوشيال (`required` كدالة). فحساب جوجل مالوش باسورد، ولو حاول يعمل login عادي هيجيله رد واضح إن الحساب ده بيدخل بالسوشيال.

**4. X (تويتر)** بيستخدم OAuth 1.0a اللي محتاج session للـ handshake. عشان مانضيفش `express-session` كده، عملت `requestTokenStore` في الذاكرة. **دي أكتر نقطة محتاجة تجربة منك** — لو ظهر خطأ `Failed to find request token in session` سطّب `express-session` وركّبه قبل passport.

### تسطيب

```bash
npm i passport passport-google-oauth20 passport-facebook passport-twitter
```

وضفتهم في `package.json` بالفعل. في الـ callback URLs اللي هتسجّلها عند المزوّدين:

```
http://localhost:3000/auth/google/callback
http://localhost:3000/auth/facebook/callback
http://localhost:3000/auth/twitter/callback
```

---

## المرحلة الرابعة — النواقص الخمسة + الوحدات المكمّلة

### 1. تسجيل الخروج ✅

```
POST /auth/logout       ← يبطّل توكن الجلسة الحالية
POST /auth/logout-all    ← يبطّل كل جلسات المستخدم
```

قبل كده مسح التوكن من `localStorage` مكانش بيعمل حاجة على السيرفر — التوكن يفضل صالح لحد ما يخلص. دلوقتي `isValid: false` في قاعدة البيانات فورًا.

### 2. لينك تأكيد الإيميل ✅

لو حطيت `CONFIRM_EMAIL_REDIRECT_URL` في الـ `.env` → المستخدم يترمي على صفحة في الفرونت. لو سيبتها فاضية → بيرجّع الـ JSON القديم. **مفيش كسر لأي سلوك قديم.**

### 3. موديول المستخدم `/user` ✅

| Endpoint | الوظيفة |
|---|---|
| `GET /user/profile` | بيانات الحساب |
| `PATCH /user/profile` | تعديل الاسم/الموبايل/النوع |
| `PATCH /user/password` | تغيير الباسورد (بيطلب القديم + بيسجّل خروج من كل الأجهزة) |
| `PATCH /user/profile-image` | رفع صورة شخصية |
| `DELETE /user/profile` | حذف الحساب |
| `GET /user` | قائمة المستخدمين (أدمن) |
| `PATCH /user/:userId/role` | ترقية/تنزيل مستخدم (أدمن) |

**قرار مهم:** حذف الحساب **soft delete** مش حذف فعلي — لأن حذف اليوزر بيكسر مراجع الأوردرات القديمة. بنعلّم `isDeleted: true` ونعدّل الإيميل عشان يتحرّر للتسجيل تاني، والحساب مبقاش يقدر يدخل.

**إعادة هيكلة مصاحبة:** موديل `User` اتنقل من `modules/auth/` لـ `modules/user/` لأنه كيان مش خدمة مصادقة — `auth` بقى مسؤول عن الجلسات والتوكينات بس.

### 4. أول أدمن ✅

مفيش endpoint بيدّي صلاحية أدمن (ده صح أمنيًا). بدل ما تعدّل في MongoDB بإيدك:

```bash
npm run create-admin your@email.com
```

### 5. Stripe Webhook ✅

```
POST /order/webhook
```

- بيتحقق من التوقيع بـ `STRIPE_WEBHOOK_SECRET` على الـ **raw body** (ضفت `express.raw` للمسار ده تحديدًا).
- `checkout.session.completed` → `isPaid: true` + `paidAt`.
- `checkout.session.expired` → إلغاء الأوردر وإرجاع المخزون.
- حقول جديدة في الأوردر: `isPaid`, `paidAt`, `paymentSessionId`.

للتجربة محليًا:

```bash
stripe listen --forward-to localhost:3000/order/webhook
```

### 6. المفضّلة (Wishlist) ✅

```
GET    /wishlist
POST   /wishlist              { productId }
DELETE /wishlist/:productId
```

بيستخدم `$addToSet` فمفيش تكرار، و`upsert` فمش محتاج تنشئ قائمة الأول. بيرجّع قائمة فاضية بدل 404.

### 7. طبقة حماية أساسية ✅

- **هيدرات أمان**: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, و`HSTS` في الإنتاج + إخفاء `X-Powered-By`.
- **Rate limiting** على `login` و `register` و `forgetPassword` و `resetPassword`: ٢٠ محاولة كل ١٥ دقيقة لكل IP.

الاتنين **من غير أي مكتبة إضافية**. ملاحظة: العدّاد في ذاكرة العملية، فلو نشرت على أكتر من instance هتحتاج Redis.

---

## خريطة الـ API النهائية — ٥١ endpoint

| القسم | عام | مسجّل | أدمن |
|---|---|---|---|
| **auth** | register · login · confirmEmail · forgetPassword · resetPassword | me · logout · logout-all | — |
| **social** | google · facebook · twitter (+ callbacks) | — | — |
| **user** | — | profile (عرض/تعديل/حذف) · password · profile-image | قائمة المستخدمين · تغيير الدور |
| **category / subCategory / brand** | عرض | — | إنشاء · تعديل · حذف |
| **product** | قائمة · تفاصيل · حسب القسم | — | إنشاء · حذف |
| **review** | عرض تقييمات منتج | إضافة · تعديل · حذف | حذف أي تقييم |
| **cart** | — | عرض · إضافة · حذف | — |
| **wishlist** | — | عرض · إضافة · حذف | — |
| **order** | webhook | إنشاء · قائمتي · تفاصيل · إلغاء | — |
| **coupon** | عرض | — | إنشاء · تعديل · حذف |

---

## قبل ما تشغّل

```bash
npm install                    # للـ passport فقط، الباقي متسطّب بالفعل
cp .env.example .env           # وعدّل القيم
npm run dev
npm run create-admin you@mail.com
```

**الـ `.env` فيه متغيرات جديدة كلها اختيارية** — من غيرها المشروع بيشتغل بنفس السلوك القديم:
`CONFIRM_EMAIL_REDIRECT_URL` · `STRIPE_WEBHOOK_SECRET` · `GOOGLE_*` · `FACEBOOK_*` · `TWITTER_*` · `OAUTH_SUCCESS_REDIRECT`

---

## ⚠️ حاجات محتاجة تجربتك

مقدرتش أشغّل السيرفر (البيئة عندي من غير إنترنت فمفيش `npm install`). اتأكدت من صياغة **١١٠ ملف** ومن كل مسارات الاستيراد آليًا، لكن دول محتاجين تجربة فعلية:

1. **X (Twitter) OAuth** — أعلى نقطة شك، زي ما شرحت فوق.
2. **الـ webhook** — لازم تجرّبه بـ `stripe listen`.
3. **رفع الصور** بعد نقل موديل اليوزر (المسارات اتظبطت لكن التجربة أأمن).

---

## ملحق — مكمّلات لوحة التحكم

اتضافوا بعد ما اتصممت شاشات الأدمن، عشان يشتغلوا معاها:

| المسار | الوظيفة |
|---|---|
| `PATCH /product/:productId` | تعديل منتج — كل الحقول اختيارية، ورفع صور جديدة بيستبدل القديمة ويمسحها من Cloudinary |
| `GET /order/all` | كل طلبات المتجر مع بيانات العميل، بترقيم صفحات وفلترة بالحالة وحالة الدفع |
| `PATCH /order/:orderId/status` | تغيير الحالة (shipped / delivered / …) — التحويل لملغي أو مسترجع **بيرجّع المخزون تلقائيًا**، والطلب المنتهي مبقاش يتغيّر |
| `GET /admin/stats?days=30` | كل أرقام الداشبورد من نداء واحد |

**موديول `admin` جديد** — مالوش موديل ولا ريبوزيتوري، لأنه قراءة فقط وبيركّب ريبوزيتوريز الموديولات التانية. الإيرادات بتتحسب **جوه MongoDB** بـ aggregation بتخصم نسبة الكوبون وتستبعد الطلبات الملغية، مش في الـ Node.

**ترتيب مقصود في الراوتر:** `GET /order/all` متسجّل **قبل** `GET /order/:orderId`، وإلا Express كان هيفسّر كلمة `all` على إنها معرّف طلب.

الإجمالي بقى **٥٥ endpoint**.

---

## الخطوة الجاية: الفرونت

الباك إند جاهز. قول لي وأديك تقسيمة صفحات المتجر على دفعات ٤ صفحات (زي ما Stitch بيسمح) مع وصف كل صفحة والـ endpoints اللي بتناديها، بستايل minimalist.
