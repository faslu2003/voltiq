import User from "../src/models/User.js";
import Address from "../src/models/Address.js";
import Category from "../src/models/Category.js";
import Brand from "../src/models/Brand.js";
import Order from "../src/models/Order.js";

import * as authService from "../services/authService.js";
import * as userService from "../services/userService.js";

import * as invoiceService from "../services/invoiceService.js";

import STATUS_CODES from "../constants/statusCode.js";

// SIGN UP

export const getSignup = (req, res) => {
    if (req.session.user) {
        return res.redirect("/home");
    }

    const error = req.session.error || null;
    req.session.error = null;

    const data = req.session.data || {};
    req.session.data = null;

    res.render("user/signup", { error, data });
};

export const postSignup = async (req, res) => {
    try {
        const result = await authService.signup(req.body);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = {
                fullName: req.body.fullName,
                email: req.body.email,
                phoneNumber: req.body.phoneNumber
            };
            return res.redirect("/signup");
        }

        if (result.success) {
            req.session.pendingUser = result.pendingUser;
            req.session.otp = result.otp;
            req.session.otpExpiry = result.otpExpiry;
            req.session.resendOtpExpiry = result.resendOtpExpiry;

            return res.redirect("/signup/verification");
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";
        res.redirect("/signup");
    }
};

export const getSignupVerification = (req, res) => {
    const error = req.session.error || null;
    req.session.error = null;

    const resendSeconds = Math.max(0, Math.ceil((req.session.resendOtpExpiry - Date.now()) / 1000));

    res.render("user/signup-verification", { error, resendSeconds });
};

export const postSignupVerification = async (req, res) => {
    try {
        const result = await authService.signupVerification(req.body, req.session);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/signup/verification");
        }

        if (result.success) {
            req.session.message = result.message;
            return res.redirect("/signin");
        }
    } catch (err) {
        console.error(err);
        req.session.error = "Something went wrong. Please try again";
        return res.redirect("/signup");
    }
};

// SIGN IN

export const getSignin = (req, res) => {
    if (req.session.user) {
        return res.redirect("/home");
    }

    const message = req.session.message || null;
    req.session.message = null;

    const error = req.session.error || null;
    req.session.error = null;

    const data = req.session.data || {};
    req.session.data = null;

    res.render("user/signin", { error, message, data });
};

export const postSignin = async (req, res) => {
    try {
        const result = await authService.signin(req.body);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = {
                email: req.body.email
            };
            return res.redirect("/signin");
        }

        const user = result.user;

        if (result.success) {
            req.session.user = {
                id: user._id
            };

            return res.redirect("/home");
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        return res.redirect("/signin");
    }
};

export const googleAuth = async (req, res) => {
    try {
        const googleUser = await authService.googleAuth(req.body.credential);

        const result = await authService.googleSignin(googleUser);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/signin");
        }

        req.session.user = {
            id: result.user._id
        };

        return res.redirect("/home");
    } catch (err) {
        console.log(err);
        req.session.error = "Google authentication failed. Please try again.";

        return res.redirect("/signin");
    }
};

export const getForgotPassword = (req, res) => {
    const error = req.session.error || null;
    req.session.error = null;

    const message = req.session.message || null;
    req.session.message = null;

    res.render("user/forgot-password", { error, message });
};

export const postForgotPassword = async (req, res) => {
    try {
        const result = await authService.forgotPassword(req.body);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/signin/password/forgot");
        }

        if (result.success) {
            req.session.message = result.message;
            return res.redirect("/signin/password/forgot");
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";
        return res.redirect("/signin/password/forgot");
    }
};

export const getResetPassword = async (req, res) => {
    const { token } = req.params;

    try {
        const result = await authService.validateResetToken(token);

        if (!result.success) {
            return res.render("user/reset-password", { error: result.message, token });
        }

        return res.render("user/reset-password", { error: null, token });
    } catch (err) {
        console.log(err);

        return res.render("user/reset-password", {
            error: "Something went wrong. Please try again.",
            token
        });
    }
};

export const postResetPassword = async (req, res) => {
    const { token } = req.params;

    try {
        const result = await authService.resetPassword(token, req.body);

        if (!result.success) {
            return res.render("user/reset-password", {
                error: result.message,
                token
            });
        }

        return res.redirect("/signin");
    } catch (err) {
        console.error(err);

        return res.render("user/reset-password", {
            error: "Something went wrong. Please try again.",
            token
        });
    }
};

// HOME

export const getHome = async (req, res) => {
    const userId = req.session.user.id;

    const cartLength = await userService.cartLength(userId);
    const wishlistLength = await userService.wishlistLength(userId);

    res.render("user/home", { cartLength, wishlistLength });
};

// PROFILE

export const getProfile = async (req, res) => {
    const user = await User.findById(req.session.user.id);

    const message = req.session.message || null;
    req.session.message = null;

    res.render("user/profile", { user, message });
};

export const getEditProfile = async (req, res) => {
    const user = await User.findById(req.session.user.id);

    const error = req.session.error || null;
    req.session.error = null;

    const data = req.session.data || {};
    req.session.data = null;

    res.render("user/edit-profile", { user, error, data });
};

export const patchEditProfile = async (req, res) => {
    try {
        const result = await userService.editProfile(req.body, req.file, req.session);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            return res.redirect("/profile/edit");
        }

        if (result.success && result.requiresEmailVerification) {
            return res.redirect("/email/verify-current");
        }

        if (result.success) {
            req.session.message = result.message;
            return res.redirect("/profile");
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        res.redirect("/profile/edit");
    }
};

// EMAIL

export const getVerifyCurrentEmail = async (req, res) => {
    const user = await User.findById(req.session.user.id);

    const error = req.session.error || null;
    req.session.error = null;

    res.render("user/verify-current-email", { user, error });
};

export const postVerifyCurrentEmail = (req, res) => {
    try {
        const result = userService.verifyCurrentEmail();

        if (result.success) {
            req.session.otp = result.otp;
            req.session.otpExpiry = result.otpExpiry;
            req.session.resendOtpExpiry = result.resendOtpExpiry;

            return res.redirect("/email/verify-otp-1");
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        return res.redirect("/email/verify-current");
    }
};

export const getVerifyOtp1 = (req, res) => {
    const error = req.session.error || null;
    req.session.error = null;

    const resendSeconds = Math.max(0, Math.ceil((req.session.resendOtpExpiry - Date.now()) / 1000));

    res.render("user/verify-otp-1", { error, resendSeconds });
};

export const postVerifyOtp1 = async (req, res) => {
    try {
        const result = await userService.verifyOtp1(req.body, req.session);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/email/verify-otp-1");
        }

        if (result.success) {
            return res.redirect("/email/verify-new");
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        res.redirect("/email/verify-otp-1");
    }
};

export const getVerifyNewEmail = async (req, res) => {
    const user = await User.findById(req.session.user.id);
    const newEmail = req.session.newEmail;

    const error = req.session.error || null;
    req.session.error = null;

    res.render("user/verify-new-email", { error, user, newEmail });
};

export const postVerifyNewEmail = async (req, res) => {
    try {
        const result = await userService.verifyNewEmail(req.body, req.session);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/email/verify-new");
        }

        if (result.success) {
            req.session.email = result.email;
            req.session.otp = result.otp;
            req.session.otpExpiry = result.otpExpiry;
            req.session.resendOtpExpiry = result.resendOtpExpiry;

            return res.redirect("/email/verify-otp-2");
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        res.redirect("/email/verify-new");
    }
};

export const getVerifyOtp2 = (req, res) => {
    const error = req.session.error || null;
    req.session.error = null;

    const resendSeconds = Math.max(0, Math.ceil((req.session.resendOtpExpiry - Date.now()) / 1000));

    res.render("user/verify-otp-2", { error, resendSeconds });
};

export const postVerifyOtp2 = async (req, res) => {
    try {
        const result = await userService.verifyOtp2(req.body, req.session);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/email/verify-otp-2");
        }

        if (result.success) {
            req.session.message = result.message;
            return res.redirect("/profile");
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        res.redirect("/email/verify-otp-1");
    }
};

export const resendOtp = async (req, res) => {
    const result = await userService.resendOtp(req.session);

    return res.json(result);
};

export const getChangePassword = (req, res) => {
    const error = req.session.error || null;
    req.session.error = null;

    res.render("user/change-password", { error });
};

export const patchChangePassword = async (req, res) => {
    try {
        const result = await userService.changePassword(req.body, req.session);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/change-password");
        }

        req.session.message = result.message;
        return res.redirect("/profile");
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        res.redirect("/change-password");
    }
};

// ADDRESS

export const getAddress = async (req, res) => {
    const user = await User.findById(req.session.user.id);

    const addresses = await Address.find({ userId: req.session.user.id });

    res.render("user/address", { user, addresses });
};

export const getAddAddress = async (req, res) => {
    const user = await User.findById(req.session.user.id);

    const error = req.session.error || null;
    req.session.error = null;

    const data = req.session.data || {};
    req.session.data = null;

    const redirect = req.query.redirect || "";

    res.render("user/add-address", { error, user, data, redirect });
};

export const postAddAddress = async (req, res) => {
    try {
        const result = await userService.addAddress(req.body, req.session);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            const redirect = req.body.redirect === "checkout" ? "?redirect=checkout" : "";
            return res.redirect(`/address/add${redirect}`);
        }

        if (result.success) {
            if (req.body.redirect === "checkout") {
                return res.redirect("/checkout");
            } else {
                return res.redirect("/address");
            }
        }
    } catch (err) {
        console.error(err);
        req.session.error = "Something went wrong. Please try again";
        const redirect = req.body.redirect === "checkout" ? "?redirect=checkout" : "";
        return res.redirect(`/address/add${redirect}`);
    }
};

export const getEditAddress = async (req, res) => {
    const address = await Address.findOne({ _id: req.params.id, userId: req.session.user.id });

    const error = req.session.error || null;
    req.session.error = null;

    const data = req.session.data || {};
    req.session.data = null;

    const redirect = req.query.redirect || "";

    res.render("user/edit-address", { address, error, data, redirect });
};

export const patchEditAddress = async (req, res) => {
    try {
        const result = await userService.editAddress(req.params.id, req.body, req.session);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            const redirect = req.body.redirect === "checkout" ? "?redirect=checkout" : "";
            return res.redirect(`/address/edit/${req.params.id}${redirect}`);
        }

        if (result.success) {
            if (req.body.redirect === "checkout") {
                return res.redirect("/checkout");
            } else {
                return res.redirect("/address");
            }
        }
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";
        const redirect = req.body.redirect === "checkout" ? "?redirect=checkout" : "";
        res.redirect(`/address/edit/${req.params.id}${redirect}`);
    }
};

export const deleteAddress = async (req, res) => {
    try {
        const userId = req.session.user.id;

        const result = await userService.deleteAddress(req.params.id, userId);

        if (!result.success) {
            req.session.error = result.message;
        } else {
            req.session.message = "Address deleted successfully.";
        }

        return res.redirect("/address");
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        res.redirect("/address");
    }
};

export const getProducts = async (req, res) => {
    try {
        const categories = await Category.find({ isActive: true });
        const brands = await Brand.find({ isActive: true });

        if (categories.length === 0) {
            // What should the page display when there are no active categories?
        }

        let selectedCategoryId = req.params.categoryId;

        if (!selectedCategoryId) {
            const smartphones = categories.find(
                (category) => category.categoryName === "Smartphones"
            );

            if (smartphones) {
                selectedCategoryId = smartphones._id.toString();
            } else {
                selectedCategoryId = categories[0]?._id.toString();
            }
        }

        const selectedCategory = categories.find(
            (category) => category._id.toString() === selectedCategoryId
        );

        if (req.params.categoryId && !selectedCategory) {
            return res.redirect("/products");
        }

        const search = req.query.search || "";
        const sort = req.query.sort || "newest";

        const maxPrice = Number(req.query.maxPrice) || 500000;
        const selectedBrands = req.query.brands
            ? Array.isArray(req.query.brands)
                ? req.query.brands
                : [req.query.brands]
            : [];

        const activeBrandIds = brands.map((brand) => brand._id.toString());

        const validSelectedBrands = selectedBrands.filter((brandId) =>
            activeBrandIds.includes(brandId)
        );

        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = 6;

        const userId = req.session.user.id;

        const result = await userService.getProducts(
            selectedCategoryId,
            search,
            sort,
            maxPrice,
            validSelectedBrands,
            page,
            limit,
            userId
        );

        const expanded = req.query.expanded === "true";

        const error = req.session.error || null;
        req.session.error = null;

        const wishlistVariantIds = result.wishlistVariantIds.map((variantId) => {
            return variantId.toString();
        });

        const wishlistLength = await userService.wishlistLength(userId);
        const cartLength = await userService.cartLength(userId);

        return res.render("user/products", {
            categories,
            brands,
            products: result.products,
            selectedCategoryId,
            selectedCategory,
            search,
            sort,
            maxPrice,
            selectedBrands: validSelectedBrands,
            currentPage: result.currentPage,
            totalPages: result.totalPages,
            expanded,
            error,
            wishlistVariantIds,
            wishlistLength,
            cartLength
        });
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).send("Something went wrong.");
    }
};

export const getProductDetails = async (req, res) => {
    try {
        const { productId } = req.params;
        const { variantId } = req.query;

        const result = await userService.getProductDetails(productId, variantId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/products");
        }

        const {
            product,
            selectedVariant,
            ecosystemProducts,
            categoryId,
            categoryName,
            isCategoryActive,
            isBrandActive,
            isProductAvailable
        } = result;

        const userId = req.session.user.id;
        const cartLength = await userService.cartLength(userId);
        const wishlistLength = await userService.wishlistLength(userId);

        return res.render("user/product-details", {
            product,
            selectedVariant,
            ecosystemProducts,
            categoryId,
            categoryName,
            isCategoryActive,
            isBrandActive,
            isProductAvailable,
            cartLength,
            wishlistLength
        });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/products");
    }
};

export const getWishlist = async (req, res) => {
    try {
        const userId = req.session?.user?.id;

        const result = await userService.getWishlist(userId);

        const wishlistItems = result.wishlistItems;

        const error = req.session.error || null;
        req.session.error = null;

        const cartLength = await userService.cartLength(userId);
        const wishlistLength = await userService.wishlistLength(userId);

        return res.render("user/wishlist", { wishlistItems, error, cartLength, wishlistLength });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/home");
    }
};

export const addToWishlist = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { variantId } = req.body;

        const result = await userService.addToWishlist(userId, variantId);

        return res.json(result);
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const moveToCart = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { variantId } = req.body;

        const firstResult = await userService.addToCart(userId, variantId);

        if (firstResult.success) {
            const secondResult = await userService.removeFromWishlist(userId, variantId);

            return res.json(secondResult);
        } else {
            return res.json(firstResult);
        }
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const removeWishlistItem = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { variantId } = req.body;

        const result = await userService.removeFromWishlist(userId, variantId);

        return res.json(result);
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const getCart = async (req, res) => {
    try {
        const result = await userService.getCart(req.session.user.id);

        const error = req.session.error || null;
        req.session.error = null;

        const cartItems = result.cartItems;

        const userId = req.session.user.id;
        const wishlistLength = await userService.wishlistLength(userId);

        return res.render("user/cart", { cartItems, error, wishlistLength });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/home");
    }
};

export const addToCart = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { variantId } = req.body;

        const result = await userService.addToCart(userId, variantId);

        return res.json(result);
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const updateCart = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { variantId, quantity } = req.body;

        const result = await userService.updateCart(userId, variantId, quantity);

        return res.json(result);
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const removeCartItem = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { variantId } = req.body;

        const result = await userService.removeCartItem(userId, variantId);

        return res.status(STATUS_CODES.OK).json(result);
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const getCheckout = async (req, res) => {
    try {
        const userId = req.session.user.id;

        const result = await userService.getCheckout(userId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/cart");
        }

        const addresses = result.addresses;
        const cartItems = result.cartItems;

        const coupons = result.coupons;
        const offers = result.offers;

        let discountAmount = null;
        let couponCode = null;

        let appliedCouponId = req.session.appliedCouponId;

        if (appliedCouponId) {
            const validationResult = await userService.validateCoupon(appliedCouponId, userId);

            if (!validationResult.success) {
                req.session.appliedCouponId = null;
                appliedCouponId = null;
            } else {
                const coupon = validationResult.coupon;

                const result = await userService.applyCoupon(coupon, userId);

                if (!result.success) {
                    req.session.appliedCouponId = null;
                    appliedCouponId = null;
                } else {
                    discountAmount = result.discountAmount;
                    couponCode = result.couponCode;
                }
            }
        }

        const error = req.session.error || null;
        req.session.error = null;

        res.render("user/checkout", {
            addresses,
            cartItems,
            coupons,
            offers,
            appliedCouponId,
            couponCode,
            discountAmount,
            error
        });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/cart");
    }
};

export const applyCoupon = async (req, res) => {
    try {
        const { couponId } = req.body;

        const userId = req.session.user.id;

        const validationResult = await userService.validateCoupon(couponId, userId);

        if (!validationResult.success) {
            return res.json(validationResult);
        }

        const coupon = validationResult.coupon;

        const result = await userService.applyCoupon(coupon, userId);

        if (!result.success) {
            return res.json(result);
        }

        req.session.appliedCouponId = couponId;
        return res.json(result);
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const removeCoupon = async (req, res) => {
    try {
        req.session.appliedCouponId = null;

        return res.json({
            success: true
        });
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const postCheckout = async (req, res) => {
    try {
        const userId = req.session.user.id;

        const { addressId, shippingMethod, paymentMethod } = req.body;

        const addressResult = await userService.validateAddress(addressId, userId);

        const shippingAddress = addressResult.address;

        if (!addressResult.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: addressResult.message
            });
        }

        const cartResult = await userService.validateCartItems(userId);

        if (!cartResult.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: cartResult.message
            });
        }

        const { orderItems, subtotal, totalOfferSavings } = cartResult;

        if (!paymentMethod) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: "Please select a payment method to continue."
            });
        }

        if (!["COD", "Wallet", "Razorpay"].includes(paymentMethod)) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: "Incorrect payment method."
            });
        }

        const shippingCharge = shippingMethod === "express" ? 100 : 0;
        const codCharge = paymentMethod === "COD" ? 50 : 0;

        let discountAmount = 0;
        const couponId = req.session.appliedCouponId;

        if (couponId) {
            const couponResult = await userService.validateCoupon(couponId, userId);

            if (!couponResult.success) {
                req.session.appliedCouponId = null;
                return res.status(STATUS_CODES.BAD_REQUEST).json({
                    success: false,
                    message: couponResult.message
                });
            }

            const coupon = couponResult.coupon;

            const discountResult = await userService.applyCoupon(coupon, userId);

            if (!discountResult.success) {
                return res.status(STATUS_CODES.BAD_REQUEST).json({
                    success: false,
                    message: discountResult.message
                });
            }

            discountAmount = discountResult.discountAmount;

            let allocatedDiscount = 0;

            orderItems.forEach((item, index) => {
                const itemPrice = item.orderedPrice * item.quantity;

                let itemDiscount;

                if (index === orderItems.length - 1) {
                    itemDiscount = discountAmount - allocatedDiscount;
                } else {
                    itemDiscount = Number(((itemPrice / subtotal) * discountAmount).toFixed(2));

                    allocatedDiscount += itemDiscount;
                }

                item.discountAllocated = Number(itemDiscount.toFixed(2));
            });
        }

        const totalPrice = subtotal - discountAmount + shippingCharge + codCharge;

        const orderData = {
            userId,
            orderItems,
            subtotal,
            totalOfferSavings,
            shippingAddress,
            shippingCharge,
            codCharge,
            discountAmount,
            totalPrice,
            paymentMethod,
            couponId
        };

        if (paymentMethod === "Razorpay") {
            const { order, razorpayOrder } = await userService.createPendingOrder(orderData);

            return res.status(STATUS_CODES.CREATED).json({
                success: true,
                paymentMethod,
                orderId: order.orderId,
                razorpayOrderId: razorpayOrder.id,
                amount: razorpayOrder.amount,
                currency: razorpayOrder.currency,
                keyId: process.env.RAZORPAY_KEY_ID
            });
        }

        const order = await userService.placeOrder(orderData);

        req.session.appliedCouponId = null;

        return res.status(201).json({
            success: true,
            redirectUrl: `order-success/${order.orderId}`
        });
    } catch (err) {
        console.log(err);

        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: err.message
        });
    }
};

export const getOrderSuccess = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { orderId } = req.params;

        const order = await Order.findOne({ orderId, userId });

        if (!order) {
            return res.redirect("/orders");
        }

        return res.render("user/order-success", { order });
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).send("Something went wrong.");
    }
};

// Legacy handler previously shadowed by the active getOrderFailure export below.
// const getOrderFailureLegacy = async (req, res) => {
//     try {
//         const userId = req.session.user.id;
//         const { orderId } = req.params;
//         const order = await Order.findOne({ orderId, userId });
//         if (!order) {
//             return res.redirect('/orders');
//         }
//         return res.render('user/order-failure', {
//             order,
//             keyId: process.env.RAZORPAY_KEY_ID
//         });
//     }
//     catch (err) {
//         console.log(err);
//         return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).send("Something went wrong.");
//     }
// };

export const getOrders = async (req, res) => {
    try {
        const userId = req.session.user.id;

        const user = await userService.getUser(userId);

        const currentPage = Math.max(1, parseInt(req.query.page, 10) || 1);

        const limit = 5;

        const totalOrders = await userService.totalOrders(userId);

        const totalPages = Math.ceil(totalOrders / limit);

        const page = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;

        const skip = (page - 1) * limit;

        const orders = await userService.getOrders(userId, skip, limit);

        const error = req.session.error || null;
        req.session.error = null;

        return res.render("user/order-history", {
            user,
            orders,
            pagination: {
                currentPage: page,
                totalPages
            },
            error
        });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong.";
        return;
    }
};

export const getOrderDetails = async (req, res) => {
    try {
        const userId = req.session.user.id;

        const { orderId } = req.params;

        const result = await userService.getOrder(orderId, userId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/orders");
        }

        const { order, orderSummary } = result;

        return res.render("user/order-item-details", { order, orderSummary });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/orders");
    }
};

export const getReturnItem = async (req, res) => {
    try {
        const { orderItemId } = req.params;
        const userId = req.session.user.id;

        const result = await userService.getOrderItem(orderItemId, userId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/orders");
        }

        const order = result.order;
        const orderItem = result.orderItem;

        const error = req.session.error || null;
        req.session.error = null;

        return res.render("user/return-item", { order, orderItem, error });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/orders");
    }
};

export const postReturnItem = async (req, res) => {
    try {
        const { reason, additionalDetails, orderId } = req.body;
        const { orderItemId } = req.params;
        const userId = req.session.user.id;

        const result = await userService.postReturnItem(
            orderId,
            userId,
            orderItemId,
            reason,
            additionalDetails
        );

        console.log("Return request result:", result);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect(`/orders/return/${orderItemId}`);
        }

        req.session.message = result.message;
        return res.redirect("/orders");
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        const { orderItemId } = req.params;
        return res.redirect(`/orders/return/${orderItemId}`);
    }
};

export const getCancelItem = async (req, res) => {
    try {
        const { orderItemId } = req.params;
        const userId = req.session.user.id;

        const result = await userService.getCancelItem(orderItemId, userId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/orders");
        }

        const order = result.order;
        const orderItem = result.orderItem;

        const error = req.session.error || null;
        req.session.error = null;

        return res.render("user/cancel-item", { order, orderItem, error });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/orders");
    }
};

export const postCancelItem = async (req, res) => {
    try {
        const { orderItemId } = req.params;
        const { orderId, reason } = req.body;
        const userId = req.session.user.id;

        const result = await userService.postCancelItem(orderId, userId, orderItemId, reason);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect(`/orders/cancel/${orderItemId}`);
        }

        req.session.message = result.message;
        return res.redirect("/orders");
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        const { orderItemId } = req.params;
        return res.redirect(`/orders/cancel/${orderItemId}`);
    }
};

export const getWallet = async (req, res) => {
    try {
        const userId = req.session.user.id;

        const user = await userService.getUser(userId);

        const wallet = await userService.getWallet(userId);
        const walletTransactions = wallet
            ? await userService.getWalletTransactions(wallet._id, userId)
            : [];

        res.render("user/wallet", { user, wallet, walletTransactions });
    } catch (err) {
        console.log(err);
    }
};

export const verifyPayment = async (req, res) => {
    try {
        const userId = req.session.user.id;

        const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;

        if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: "Missing payment verification details."
            });
        }

        const result = await userService.verifyPayment({
            userId,
            razorpay_payment_id,
            razorpay_order_id,
            razorpay_signature
        });

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        req.session.appliedCouponId = null;

        return res.status(STATUS_CODES.OK).json({
            success: true,
            redirectUrl: `/order-success/${result.orderId}`
        });
    } catch (err) {
        console.log(err);

        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Payment verification failed."
        });
    }
};

export const getOrderFailure = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { orderId } = req.params;

        const result = await userService.validatePendingOrder(userId, orderId);

        if (result.alreadyPaid) {
            return res.redirect(`/order-success/${orderId}`);
        }

        if (!result.success) {
            return res.redirect("/orders");
        }

        return res.render("user/order-failure", { order: result.order });
    } catch (err) {
        console.log(err);
        return res.redirect("/orders");
    }
};

export const retryPayment = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { orderId } = req.params;

        const result = await userService.retryPayment(userId, orderId);

        if (result.alreadyPaid || (result.success && result.paymentRecovered)) {
            return res.status(STATUS_CODES.OK).json({
                success: true,
                paymentRecovered: true,
                redirectUrl: `/order-success/${orderId}`
            });
        }

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        const { razorpayOrderId, amount, currency } = result;

        return res.status(STATUS_CODES.OK).json({
            success: true,
            paymentRecovered: false,
            orderId: result.orderId,
            razorpayOrderId,
            amount,
            currency,
            keyId: process.env.RAZORPAY_KEY_ID
        });
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to retry payment."
        });
    }
};

export const downloadInvoice = async (req, res) => {
    try {
        const { orderId } = req.params;
        const userId = req.session?.user?.id;

        if (!userId) {
            return res.status(STATUS_CODES.UNAUTHORIZED).json({
                success: false,
                message: "Please sign in to download the invoice."
            });
        }

        const result = await invoiceService.generateInvoicePdf(orderId, userId);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        const { pdf, invoiceNumber } = result;

        const pdfBuffer = Buffer.from(pdf);

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${invoiceNumber}.pdf"`);
        res.setHeader("Cache-Control", "no-store");

        return res.status(STATUS_CODES.OK).send(pdfBuffer);
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to download invoice. Please try again."
        });
    }
};

// LOG OUT

export const logout = (req, res) => {
    delete req.session.user;
    delete req.session.appliedCouponId;

    req.session.save((err) => {
        if (err) {
            console.log(err);
            return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).send("Logout failed.");
        }

        return res.redirect("/signin");
    });
};
