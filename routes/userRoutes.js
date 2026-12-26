import express from "express";

const router = express.Router();

import * as userController from "../controllers/userController.js";

import upload from "../config/multer.js";

import * as authMiddleware from "../middlewares/authMiddleware.js";

router.get("/signup", userController.getSignup);
router.post("/signup", userController.postSignup);

router.get("/signup/verification", userController.getSignupVerification);
router.post("/signup/verification", userController.postSignupVerification);

router.get("/signin", userController.getSignin);
router.post("/signin", userController.postSignin);

router.post("/auth/google", userController.googleAuth);

router.get("/signin/password/forgot", userController.getForgotPassword);
router.post("/signin/password/forgot", userController.postForgotPassword);

router.get("/signin/password/reset/:token", userController.getResetPassword);
router.post("/signin/password/reset/:token", userController.postResetPassword);

router.post("/resend-otp", userController.resendOtp);

router.use(
    [
        "/home",
        "/profile",
        "/email",
        "/change-password",
        "/address",
        "/products",
        "/wishlist",
        "/cart",
        "/checkout",
        "/order-success",
        "/order-failure",
        "/payment-failure",
        "/coupon",
        "/orders",
        "/wallet",
        "/logout"
    ],
    authMiddleware.authenticateUser,
    authMiddleware.checkBlocked,
    authMiddleware.trackActivity
);

router.get("/home", userController.getHome);

router.get("/profile", userController.getProfile);
router.get("/profile/edit", userController.getEditProfile);
router.patch("/profile/edit", upload.single("avatar"), userController.patchEditProfile);

router.get("/email/verify-current", userController.getVerifyCurrentEmail);
router.get("/email/verify-new", userController.getVerifyNewEmail);

router.post("/email/verify-current", userController.postVerifyCurrentEmail);
router.post("/email/verify-new", userController.postVerifyNewEmail);

router.get("/email/verify-otp-1", userController.getVerifyOtp1);
router.get("/email/verify-otp-2", userController.getVerifyOtp2);

router.post("/email/verify-otp-1", userController.postVerifyOtp1);
router.post("/email/verify-otp-2", userController.postVerifyOtp2);

router.get("/change-password", userController.getChangePassword);
router.patch("/change-password", userController.patchChangePassword);

router.get("/address", userController.getAddress);

router.get("/address/add", userController.getAddAddress);
router.post("/address/add", userController.postAddAddress);

router.get("/address/edit/:id", userController.getEditAddress);
router.patch("/address/edit/:id", userController.patchEditAddress);

router.delete("/address/delete/:id", userController.deleteAddress);

router.get("/products", userController.getProducts);
router.get("/products/:categoryId", userController.getProducts);
router.get("/products/details/:productId", userController.getProductDetails);

router.get("/wishlist", userController.getWishlist);
router.post("/wishlist/add", userController.addToWishlist);
router.post("/wishlist/move-to-cart", userController.moveToCart);
router.delete("/wishlist/remove", userController.removeWishlistItem);

router.get("/cart", userController.getCart);
router.post("/cart/add", userController.addToCart);
router.patch("/cart/update", userController.updateCart);
router.delete("/cart/remove", userController.removeCartItem);

router.get("/checkout", userController.getCheckout);
router.post("/checkout/place-order", userController.postCheckout);
router.post("/checkout/verify-payment", userController.verifyPayment);
router.post("/checkout/retry-payment/:orderId", userController.retryPayment);

router.patch("/coupon/apply", userController.applyCoupon);
router.patch("/coupon/remove", userController.removeCoupon);

router.get("/order-success/:orderId", userController.getOrderSuccess);
router.get("/order-failure/:orderId", userController.getOrderFailure);

router.get("/orders", userController.getOrders);
router.get("/orders/details/:orderId", userController.getOrderDetails);

router.get("/orders/return/:orderItemId", userController.getReturnItem);
router.post("/orders/return/:orderItemId", userController.postReturnItem);

router.get("/orders/cancel/:orderItemId", userController.getCancelItem);
router.post("/orders/cancel/:orderItemId", userController.postCancelItem);

router.get("/orders/:orderId/invoice", userController.downloadInvoice);

router.get("/wallet", userController.getWallet);

router.post("/logout", userController.logout);

export default router;
