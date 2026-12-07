/**
 * Registers every schema.
 *
 * Mongoose only knows a model once its module has been imported. A unit test
 * that exercises one service still triggers `populate()` calls reaching for
 * `User` or `Product`, and without the import those fail with
 * "Schema hasn't been registered for model". Importing the lot once in the
 * shared setup is cheaper than remembering which test needs which.
 */
import "../src/modules/user/user.model.js";
import "../src/modules/auth/token.model.js";
import "../src/modules/product/product.model.js";
import "../src/modules/product/stockReservation.model.js";
import "../src/modules/category/category.model.js";
import "../src/modules/subCategory/subCategory.model.js";
import "../src/modules/brand/brand.model.js";
import "../src/modules/cart/cart.model.js";
import "../src/modules/order/order.model.js";
import "../src/modules/order/webhookEvent.model.js";
import "../src/modules/coupon/coupon.model.js";
import "../src/modules/review/review.model.js";
import "../src/modules/wishlist/wishlist.model.js";
import "../src/modules/post/post.model.js";
import "../src/modules/audit/audit.model.js";
import "../src/modules/settings/settings.model.js";
import "../src/modules/tax/tax.model.js";
import "../src/modules/shipping/shipping.model.js";
import "../src/modules/returns/returns.model.js";
import "../src/modules/notification/notification.model.js";
import "../src/modules/loyalty/loyalty.model.js";
import "../src/modules/wallet/wallet.model.js";
import "../src/modules/giftcard/giftcard.model.js";
