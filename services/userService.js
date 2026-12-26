import User from "../src/models/User.js";
import Address from "../src/models/Address.js";
import Product from "../src/models/Product.js";
import Cart from "../src/models/Cart.js";
import Wishlist from "../src/models/Wishlist.js";
import Category from "../src/models/Category.js";
import Offer from "../src/models/Offer.js";
import Coupon from "../src/models/Coupon.js";
import CouponUsage from "../src/models/CouponUsage.js";
import Order from "../src/models/Order.js";
import Wallet from "../src/models/Wallet.js";
import WalletTransaction from "../src/models/WalletTransaction.js";

import mongoose from "mongoose";

import razorpay from "../config/razorpay.js";

import { getBulkApplicableOffers, getBestOffer, getApplicableOffers } from "../utils/offerUtils.js";
import * as orderUtils from "../utils/orderUtils.js";

import * as addressService from "./addressService.js";

import bcrypt from "bcrypt";
import * as mailer from "../utils/mailer.js";

import crypto from "node:crypto";
import Brand from "../src/models/Brand.js";

export const getUser = async (userId) => {
    return await User.findById(userId);
};

export const editProfile = async (body, file, session) => {
    const { fullName, email, phoneNumber } = body;

    const id = session.user.id;

    const user = await User.findById(id);

    if (fullName !== user.fullName) {
        const nameRegex = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
        if (!nameRegex.test(fullName)) {
            return {
                success: false,
                message: "Please enter a valid name."
            };
        }
        await User.updateOne({ _id: id }, { fullName });
    }

    if (phoneNumber !== user.phoneNumber) {
        const phoneNumRegex = /^[6-9]\d{9}$/;
        if (user.authProvider === "local") {
            if (!phoneNumRegex.test(phoneNumber)) {
                return {
                    success: false,
                    message: "Please enter a valid 10-digit phone number."
                };
            }
        }
        await User.updateOne({ _id: id }, { phoneNumber });
    }

    const removeProfilePic = body.removeProfilePic === "true";

    if (removeProfilePic) {
        await User.updateOne({ _id: id }, { $set: { profileImgUrl: null } });
    } else if (file) {
        await User.updateOne({ _id: id }, { $set: { profileImgUrl: `/uploads/${file.filename}` } });
    }

    if (email !== user.email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return {
                success: false,
                message: "Please enter a valid email address."
            };
        }
        session.newEmail = email;
        return {
            success: true,
            requiresEmailVerification: true
        };
    }

    return {
        success: true,
        message: "Edited successfully."
    };
};

export const verifyCurrentEmail = () => {
    function generateOTP() {
        return Math.floor(100000 + Math.random() * 900000).toString();
    }

    const otp = generateOTP();
    console.log("OTP:", otp);

    return {
        success: true,
        otp,
        otpExpiry: Date.now() + 3 * 60 * 1000,
        resendOtpExpiry: Date.now() + 60 * 1000
    };
};

export const verifyOtp1 = (body, session) => {
    const enteredOTP = Object.values(body).join("");

    if (Date.now() > session.otpExpiry) {
        return {
            success: false,
            message: "OTP has expired."
        };
    }

    if (enteredOTP !== session.otp) {
        return {
            success: false,
            message: "Entered OTP is invalid."
        };
    }

    return {
        success: true
    };
};

export const verifyNewEmail = (body, session) => {
    function generateOTP() {
        return Math.floor(100000 + Math.random() * 900000).toString();
    }

    const otp = generateOTP();
    console.log("OTP:", otp);

    return {
        success: true,
        email: session.newEmail,
        otp,
        otpExpiry: Date.now() + 3 * 60 * 1000,
        resendOtpExpiry: Date.now() + 60 * 1000
    };
};

export const verifyOtp2 = async (body, session) => {
    const enteredOTP = Object.values(body).join("");

    if (Date.now() > session.otpExpiry) {
        return {
            success: false,
            message: "OTP has expired."
        };
    }

    if (enteredOTP !== session.otp) {
        return {
            success: false,
            message: "Entered OTP is invalid."
        };
    }

    await User.updateOne({ _id: session.user.id }, { email: session.newEmail });

    delete session.newEmail;
    delete session.otp;
    delete session.otpExpiry;

    return {
        success: true,
        message: "Email updated successfully."
    };
};

export const resendOtp = async (session) => {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const email = session.pendingUser.email;

    session.otp = otp;
    session.otpExpiry = Date.now() + 3 * 60 * 1000;
    session.resendOtpExpiry = Date.now() + 60 * 1000;

    console.log("OTP:", otp);
    await mailer.sendOTP(email, otp);

    return {
        success: true,
        resendSeconds: 60
    };
};

export const changePassword = async (body, session) => {
    const { currentPassword, newPassword, confirmPassword } = body;

    const user = await User.findById(session.user.id);

    if (user.authProvider === "google") {
        return {
            success: false,
            message: "Password cannot be changed for accounts created with Google."
        };
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
        return {
            success: false,
            message: "Please enter the correct password."
        };
    }

    const passwordRegex =
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&^#()_\-+=])[A-Za-z\d@$!%*?&^#()_\-+=]{8,}$/;

    if (!passwordRegex.test(newPassword)) {
        return {
            success: false,
            message:
                "Password must be at least 8 characters long and include at least one uppercase letter, one lowercase letter, one number, and one special character."
        };
    }

    if (newPassword === currentPassword) {
        return {
            success: false,
            message: "New password cannot be the same as your current password."
        };
    }

    if (newPassword !== confirmPassword) {
        return {
            success: false,
            message: "Passwords do not match."
        };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await User.updateOne({ _id: session.user.id }, { password: hashedPassword });

    return {
        success: true,
        message: "Password changed successfully."
    };
};

function normalize(value) {
    return value
        ?.toLowerCase()
        .replace(/[^\w\s]/g, "")
        .trim();
}

export const addAddress = async (body, session) => {
    const {
        fullName,
        phoneNumber,
        pincode,
        houseName,
        locality,
        landmark,
        city,
        state,
        addressType
    } = body;

    if (
        !fullName ||
        !phoneNumber ||
        !pincode ||
        !houseName ||
        !locality ||
        !city ||
        !state ||
        !addressType
    ) {
        return {
            success: false,
            message: "Please fill in all the fields."
        };
    }

    const isDefault = body.isDefault === "true";

    if (isDefault) {
        const defaultAddress = await Address.findOne({ userId: session.user.id, isDefault: true });

        if (defaultAddress) {
            await Address.updateOne({ _id: defaultAddress._id }, { isDefault: false });
        }
    }

    const nameRegex = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
    if (!nameRegex.test(fullName)) {
        return {
            success: false,
            message: "Please enter a valid name."
        };
    }

    const phoneNumRegex = /^[6-9]\d{9}$/;
    if (!phoneNumRegex.test(phoneNumber)) {
        return {
            success: false,
            message: "Please enter a valid 10-digit phone number."
        };
    }

    const pincodeRegex = /^[1-9][0-9]{5}$/;
    if (!pincodeRegex.test(pincode)) {
        return {
            success: false,
            message: "Please enter a valid 6-digit PIN code."
        };
    }

    const result = await addressService.validateAddress(body);
    console.log("GEOAPIFY RESULT:", result);

    if (!result.results || result.results.length === 0) {
        return {
            success: false,
            message: "We couldn't verify this address. Please check your address details."
        };
    }

    const isValidAddress = result.results.some((address) => {
        const countryMatches = address.country_code?.toLowerCase() === "in";

        const pincodeMatches = address.postcode === pincode;

        const stateMatches = address.state?.toLowerCase() === state.toLowerCase();

        const submittedLocality = normalize(locality);
        const submittedCity = normalize(city);

        const geoLocations = [
            address.name,
            address.street,
            address.city,
            address.town,
            address.hamlet,
            address.suburb,
            address.county,
            address.county_district,
            address.state_district
        ].map(normalize);

        const locationMatches = geoLocations.some(
            (location) =>
                location === submittedLocality ||
                location === submittedCity ||
                location?.includes(submittedLocality) ||
                submittedLocality.includes(location) ||
                location?.includes(submittedCity) ||
                submittedCity.includes(location)
        );

        return countryMatches && pincodeMatches && stateMatches && locationMatches;
    });

    if (!isValidAddress) {
        return {
            success: false,
            message: "The address could not be verified. Please check your address details."
        };
    }

    const totalAddresses = await Address.countDocuments({ userId: session.user.id });
    if (totalAddresses >= 3) {
        return {
            success: false,
            message: "You can only add maximum 3 addresses"
        };
    }

    await Address.create({
        userId: session.user.id,
        fullName,
        phoneNumber,
        pincode,
        houseName,
        locality,
        landmark,
        city,
        state,
        addressType,
        isDefault
    });

    return {
        success: true
    };
};

export const editAddress = async (addressId, body, session) => {
    const {
        fullName,
        phoneNumber,
        pincode,
        houseName,
        locality,
        landmark,
        city,
        state,
        addressType
    } = body;

    const isDefault = body.isDefault === "true";

    if (isDefault) {
        await Address.updateMany(
            {
                userId: session.user.id,
                _id: { $ne: addressId }
            },
            {
                $set: { isDefault: false }
            }
        );
    }

    const nameRegex = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
    if (!nameRegex.test(fullName)) {
        return {
            success: false,
            message: "Please enter a valid name."
        };
    }

    const phoneNumRegex = /^[6-9]\d{9}$/;
    if (!phoneNumRegex.test(phoneNumber)) {
        return {
            success: false,
            message: "Please enter a valid 10-digit phone number."
        };
    }

    const pincodeRegex = /^[1-9][0-9]{5}$/;
    if (!pincodeRegex.test(pincode)) {
        return {
            success: false,
            message: "Please enter a valid 6-digit PIN code."
        };
    }

    const result = await addressService.validateAddress(body);
    if (!result.results || result.results.length === 0) {
        return {
            success: false,
            message: "We couldn't verify this address. Please check your address details."
        };
    }

    const isValidAddress = result.results.some((address) => {
        const countryMatches = address.country_code?.toLowerCase() === "in";

        const pincodeMatches = address.postcode === pincode;

        const stateMatches = address.state?.toLowerCase() === state.toLowerCase();

        const submittedLocality = normalize(locality);
        const submittedCity = normalize(city);

        const geoLocations = [
            address.name,
            address.street,
            address.city,
            address.town,
            address.hamlet,
            address.suburb,
            address.state_district,
            address.county
        ].map(normalize);

        const locationMatches = geoLocations.some(
            (location) =>
                location === submittedLocality ||
                location === submittedCity ||
                location?.includes(submittedLocality) ||
                submittedLocality.includes(location) ||
                location?.includes(submittedCity) ||
                submittedCity.includes(location)
        );

        return countryMatches && pincodeMatches && stateMatches && locationMatches;
    });

    if (!isValidAddress) {
        return {
            success: false,
            message: "The address could not be verified. Please check your address details."
        };
    }

    await Address.updateOne(
        { _id: addressId, userId: session.user.id },
        {
            $set: {
                fullName,
                phoneNumber,
                pincode,
                houseName,
                locality,
                landmark,
                city,
                state,
                addressType,
                isDefault
            }
        }
    );

    return {
        success: true
    };
};

export const deleteAddress = async (addressId, userId) => {
    const session = await mongoose.startSession();

    try {
        const result = await session.withTransaction(async () => {
            const deletedAddress = await Address.findOneAndDelete(
                { _id: addressId, userId },
                { session }
            );

            if (!deletedAddress) {
                return {
                    success: false,
                    message: "Address not found."
                };
            }

            if (deletedAddress.isDefault) {
                await Address.findOneAndUpdate(
                    { userId },
                    { $set: { isDefault: true } },
                    {
                        sort: { _id: 1 },
                        session
                    }
                );
            }

            return {
                success: true,
                message: "Address deleted successfully."
            };
        });

        return result;
    } finally {
        await session.endSession();
    }
};

export const getProducts = async (
    categoryId,
    search,
    sort,
    maxPrice,
    selectedBrands,
    page,
    limit,
    userId
) => {
    const query = {
        categoryId,
        isActive: true
    };

    if (search) {
        query.name = {
            $regex: search,
            $options: "i"
        };
    }

    if (selectedBrands.length > 0) {
        query.brandId = {
            $in: selectedBrands
        };
    }

    let sortOption;

    switch (sort) {
        case "a-z": {
            sortOption = { name: 1 };
            break;
        }
        case "z-a": {
            sortOption = { name: -1 };
            break;
        }
        case "newest":
        default:
            sortOption = { createdAt: -1 };
            break;
    }

    const products = await Product.find(query)
        .sort(sortOption)
        .populate({
            path: "categoryId",
            match: { isActive: true }
        })
        .populate({
            path: "brandId",
            match: { isActive: true }
        })
        .lean();

    const activeProducts = products.filter((product) => {
        const hasActiveVariant = product.variants.some((variant) => variant.isActive);

        return product.categoryId && product.brandId && hasActiveVariant;
    });

    const productIds = activeProducts.map((product) => product._id);

    const categoryIds = activeProducts.map((product) => product.categoryId._id.toString());
    const uniqueCategoryIds = [...new Set(categoryIds)];

    const { productOfferMap, categoryOfferMap } = await getBulkApplicableOffers(
        productIds,
        uniqueCategoryIds
    );

    for (const product of activeProducts) {
        const productOffer = productOfferMap.get(product._id.toString());
        const categoryOffer = categoryOfferMap.get(product.categoryId._id.toString());

        for (const variant of product.variants) {
            const { bestOffer, discountAmount, finalPrice } = getBestOffer(
                variant.price,
                productOffer,
                categoryOffer
            );

            variant.bestOffer = bestOffer;
            variant.discountAmount = discountAmount;
            variant.finalPrice = finalPrice;
        }

        const activeVariants = product.variants.filter((variant) => variant.isActive);

        const cheapestVariant = activeVariants.reduce((cheapest, current) => {
            return current.finalPrice < cheapest.finalPrice ? current : cheapest;
        }, activeVariants[0]);

        product.displayVariant = cheapestVariant;
    }

    let filteredProducts = activeProducts;

    if (maxPrice) {
        filteredProducts = activeProducts.filter((product) => {
            return product.displayVariant.finalPrice <= maxPrice;
        });
    }

    if (sort === "price-low") {
        filteredProducts.sort((a, b) => {
            return a.displayVariant.finalPrice - b.displayVariant.finalPrice;
        });
    } else if (sort === "price-high") {
        filteredProducts.sort((a, b) => {
            return b.displayVariant.finalPrice - a.displayVariant.finalPrice;
        });
    }

    const totalProducts = filteredProducts.length;
    const totalPages = Math.ceil(totalProducts / limit);
    const currentPage = Math.min(page, Math.max(totalPages, 1));
    const skip = (currentPage - 1) * limit;

    const paginatedProducts = filteredProducts.slice(skip, skip + limit);

    const wishlist = await Wishlist.findOne({ userId });

    const wishlistVariantIds = wishlist ? wishlist.variants : [];

    return {
        products: paginatedProducts,
        currentPage,
        totalPages,
        totalProducts,
        wishlistVariantIds
    };
};

export const getProductDetails = async (productId, variantId) => {
    const product = await Product.findById(productId).lean();

    if (!product) {
        return {
            success: false,
            message: "Product not found."
        };
    }

    const categoryId = product.categoryId;

    const { productOffer, categoryOffer } = await getApplicableOffers(product._id, categoryId);

    for (const variant of product.variants) {
        const { bestOffer, discountAmount, finalPrice } = getBestOffer(
            variant.price,
            productOffer,
            categoryOffer
        );

        variant.bestOffer = bestOffer;
        variant.discountAmount = discountAmount;
        variant.finalPrice = finalPrice;
    }

    const activeVariants = product.variants.filter((variant) => variant.isActive);

    let selectedVariant;

    if (variantId) {
        selectedVariant = activeVariants.find((variant) => {
            return variantId.toString() === variant._id.toString();
        });
    }

    if (!selectedVariant && activeVariants.length > 0) {
        selectedVariant = activeVariants.reduce((cheapest, current) => {
            return current.finalPrice < cheapest.finalPrice ? current : cheapest;
        }, activeVariants[0]);
    }

    if (!selectedVariant) selectedVariant = product.variants[0];

    const category = await Category.findOne({ _id: categoryId });

    const activeCategoryIds = await Category.distinct("_id", {
        isActive: true
    });

    let categoryName = "";
    if (category) categoryName = category.categoryName;

    const isCategoryActive = category?.isActive === true;

    const brandId = product.brandId;
    const brand = await Brand.findById(brandId);
    const isBrandActive = brand?.isActive === true;

    const ecosystemProducts = await Product.find({
        brandId,
        _id: { $ne: productId },
        categoryId: { $in: activeCategoryIds },
        isActive: true,
        "variants.isActive": true
    });

    const isProductAvailable =
        product.isActive && isCategoryActive && isBrandActive && activeVariants.length > 0;

    return {
        success: true,
        product,
        selectedVariant,
        ecosystemProducts,
        categoryId,
        categoryName,
        isCategoryActive,
        isBrandActive,
        isProductAvailable
    };
};

export const getWishlist = async (userId) => {
    const wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
        return {
            success: true,
            wishlistItems: []
        };
    }

    const variantIds = wishlist.variants;

    const wishlistItems = [];

    for (const variantId of variantIds) {
        const product = await Product.findOne({ "variants._id": variantId });

        if (!product) continue;

        const variant = product.variants.find((variant) => {
            return variant._id.toString() === variantId.toString();
        });

        wishlistItems.push({
            product,
            variant,
            isActive: product.isActive
        });
    }

    return {
        success: true,
        wishlistItems
    };
};

export const addToWishlist = async (userId, variantId) => {
    const product = await Product.findOne({ "variants._id": variantId });

    if (!product) {
        return {
            success: false,
            message: "Product not found."
        };
    }

    if (!product.isActive) {
        return {
            success: false,
            message: "This product is unavailable."
        };
    }

    const variant = product.variants.find((variant) => {
        return variant._id.toString() === variantId;
    });

    if (!variant) {
        return {
            success: false,
            message: "Variant not found."
        };
    }

    if (!variant.isActive) {
        return {
            sucess: false,
            message: "This product variant is unavailable."
        };
    }

    if (variant.stock === 0) {
        return {
            success: false,
            message: "This product is out of stock."
        };
    }

    const wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
        await Wishlist.create({
            userId,
            variants: [variant._id]
        });

        return {
            success: true,
            message: "Added to wishlist."
        };
    } else {
        const alreadyExists = wishlist.variants.some((id) => {
            return id.toString() === variantId;
        });

        if (alreadyExists) {
            return {
                success: false,
                message: "This item is already in your wishlist."
            };
        } else {
            wishlist.variants.push(variant._id);
            await wishlist.save();
        }
    }

    return {
        success: true,
        message: "Added to wishlist."
    };
};

export const removeFromWishlist = async (userId, variantId) => {
    const wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
        return {
            success: true,
            wishlistItems: []
        };
    }

    const varId = wishlist.variants.find((variant) => {
        return variant.toString() === variantId;
    });

    if (!varId) {
        return {
            success: false,
            message: "Variant not found in wishlist."
        };
    }

    await Wishlist.updateOne(
        { userId },
        {
            $pull: {
                variants: varId
            }
        }
    );

    return {
        success: true,
        message: "Product variant removed from wishlist."
    };
};

export const getCart = async (userId) => {
    const cart = await Cart.findOne({ userId });

    if (!cart) {
        return {
            success: true,
            cartItems: []
        };
    }

    const items = cart.items;

    const variantIds = items.map((item) => item.variantId);

    const products = await Product.find({
        "variants._id": { $in: variantIds }
    })
        .populate("categoryId")
        .lean();

    const variantMap = new Map();

    for (const product of products) {
        for (const variant of product.variants) {
            variantMap.set(variant._id.toString(), { product, variant });
        }
    }

    const productIds = products.map((product) => product._id);

    const categoryIds = products
        .map((product) => product.categoryId?._id.toString())
        .filter((id) => id !== undefined);
    const uniqueCategoryIds = [...new Set(categoryIds)];

    const { productOfferMap, categoryOfferMap } = await getBulkApplicableOffers(
        productIds,
        uniqueCategoryIds
    );

    const cartItems = [];

    for (const item of items) {
        const variantId = item.variantId;

        const entry = variantMap.get(variantId.toString());

        if (!entry) continue;

        const { product, variant } = entry;

        const productOffer = productOfferMap.get(product._id.toString());
        const categoryOffer = categoryOfferMap.get(product.categoryId?._id.toString());

        const { bestOffer, discountAmount, finalPrice } = getBestOffer(
            variant.price,
            productOffer,
            categoryOffer
        );

        variant.bestOffer = bestOffer;
        variant.discountAmount = discountAmount;
        variant.finalPrice = finalPrice;

        const isActive = Boolean(
            product.isActive && variant.isActive && product.categoryId?.isActive
        );

        cartItems.push({
            product,
            variant,
            quantity: item.quantity,
            isActive
        });
    }

    return {
        success: true,
        cartItems
    };
};

export const addToCart = async (userId, variantId) => {
    const product = await Product.findOne({ "variants._id": variantId });

    if (!product) {
        return {
            success: false,
            message: "Product not found."
        };
    }

    if (!product.isActive) {
        return {
            success: false,
            message: "This product is unavaiable."
        };
    }

    const variant = product.variants.find((variant) => {
        return variant._id.toString() === variantId;
    });

    if (!variant) {
        return {
            success: false,
            message: "Product variant not found."
        };
    }

    if (!variant.isActive) {
        return {
            success: false,
            message: "The product variant is unavailable."
        };
    }

    if (variant.stock === 0) {
        return {
            success: false,
            message: "The product is out of stock."
        };
    }

    const cart = await Cart.findOne({ userId });

    if (!cart) {
        await Cart.create({
            userId,
            items: [
                {
                    variantId: variant._id,
                    quantity: 1
                }
            ]
        });

        return {
            success: true,
            message: "Product added to cart successfully."
        };
    } else {
        const item = cart.items.find((item) => {
            return item.variantId.toString() === variantId;
        });

        if (!item) {
            cart.items.push({
                variantId: variant._id,
                quantity: 1
            });

            await cart.save();
        } else {
            if (item.quantity >= variant.stock) {
                return {
                    success: false,
                    message: "The required quantity exceeds the stock."
                };
            }

            item.quantity += 1;

            await cart.save();
        }
    }

    return {
        success: true,
        message: "Product added to cart successfully."
    };
};

export const updateCart = async (userId, variantId, quantity) => {
    if (!Number.isInteger(quantity) || quantity <= 0) {
        return {
            success: false,
            message: "Invalid quantity."
        };
    }

    const cart = await Cart.findOne({ userId });

    if (!cart) {
        return {
            success: false,
            message: "Cart not found."
        };
    }

    const item = cart.items.find((item) => {
        return item.variantId.toString() === variantId;
    });

    if (!item) {
        return {
            success: false,
            message: "Item not found in cart."
        };
    }

    const product = await Product.findOne({ "variants._id": variantId }).populate("categoryId");

    if (!product) {
        return {
            success: false,
            message: "Product not found."
        };
    }

    const variant = product.variants.find((variant) => {
        return variant._id.toString() === variantId;
    });

    if (!variant) {
        return {
            success: false,
            message: "Variant not found."
        };
    }

    const isActive = Boolean(product.isActive && variant.isActive && product.categoryId?.isActive);

    if (!isActive) {
        return {
            success: false,
            message: "Item is unavailable."
        };
    }

    if (quantity > variant.stock) {
        return {
            success: false,
            message: "The required quantity exceeds the stock."
        };
    }

    item.quantity = quantity;
    await cart.save();

    return {
        success: true,
        message: "Updated quantity successfully."
    };
};

export const removeCartItem = async (userId, variantId) => {
    const cart = await Cart.findOne({ userId });

    if (!cart) {
        return {
            success: false,
            message: "Cart not found."
        };
    }

    const index = cart.items.findIndex((item) => {
        return item.variantId.toString() === variantId;
    });

    if (index === -1) {
        return {
            success: false,
            message: "Product variant not found."
        };
    }

    cart.items.splice(index, 1);

    await cart.save();

    return {
        success: true,
        message: "Item removed from cart successfully."
    };
};

export const getCheckout = async (userId) => {
    const addresses = await Address.find({ userId }).sort({ isDefault: -1 });

    const result = await getCart(userId);
    const { cartItems } = result;

    if (cartItems.length === 0) {
        return {
            success: false,
            message: "There are no items in your cart."
        };
    }

    const hasInactiveItems = cartItems.some((item) => !item.isActive);

    if (hasInactiveItems) {
        return {
            success: false,
            message: "One or more products are unavailable. Please remove them to continue."
        };
    }

    const hasInsufficientStock = cartItems.some((item) => item.quantity > item.variant.stock);

    if (hasInsufficientStock) {
        return {
            success: false,
            message: "One or more items exceed the available stock. Please update your cart."
        };
    }

    const now = new Date();

    const coupons = await Coupon.find({
        isActive: true,
        startDate: { $lte: now },
        $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
        $expr: {
            $or: [
                { $eq: [{ $ifNull: ["$usageLimit", null] }, null] },
                { $lt: [{ $ifNull: ["$usedCount", 0] }, "$usageLimit"] }
            ]
        }
    });

    const offers = await Offer.find({ isActive: true });

    return {
        success: true,
        addresses,
        cartItems,
        coupons,
        offers
    };
};

export const validateCoupon = async (couponId, userId) => {
    const coupon = await Coupon.findById(couponId);

    if (!coupon) {
        return {
            success: false,
            message: "The coupon is invalid or has expired."
        };
    }

    if (!coupon.isActive) {
        return {
            success: false,
            message: "The coupon is invalid or has expired."
        };
    }

    const currentDate = Date.now();

    if (currentDate < coupon.startDate.getTime()) {
        return {
            success: false,
            message: "This coupon is not available yet."
        };
    }

    if (coupon.expiryDate) {
        if (currentDate >= coupon.expiryDate.getTime()) {
            return {
                success: false,
                message: "The coupon has expired."
            };
        }
    }

    const couponUsage = await CouponUsage.countDocuments({ couponId, userId });

    if (couponUsage >= coupon.perUserLimit) {
        return {
            success: false,
            message: "You have reached the usage limit for this coupon."
        };
    }

    if ((coupon.usedCount ?? 0) >= (coupon.usageLimit ?? Infinity)) {
        return {
            success: false,
            message: "This coupon has reached its maximum usage limit."
        };
    }

    if (coupon.firstOrderOnly) {
        const orderCount = await Order.countDocuments({
            userId,
            orderStatus: { $ne: "Pending" }
        });

        if (orderCount !== 0) {
            return {
                success: false,
                message: "This coupon is only applicable for your first order."
            };
        }
    }

    return {
        success: true,
        coupon
    };
};

export const applyCoupon = async (coupon, userId) => {
    const couponCode = coupon.couponCode;

    let discountAmount;

    let subtotal = 0;

    const result = await getCart(userId);
    const { cartItems } = result;

    if (cartItems.length === 0) {
        return {
            success: false,
            message: "There are no items in your cart."
        };
    }

    const hasInactiveItems = cartItems.some((item) => !item.isActive);

    if (hasInactiveItems) {
        return {
            success: false,
            message: "One or more products are unavailable. Please remove them to continue."
        };
    }

    const hasInsufficientStock = cartItems.some((item) => item.quantity > item.variant.stock);

    if (hasInsufficientStock) {
        return {
            success: false,
            message: "One or more items exceed the available stock. Please update your cart."
        };
    }

    for (const item of cartItems) {
        subtotal += item.variant.finalPrice * item.quantity;
    }

    if (subtotal < coupon.minimumPurchase) {
        const remainingPurchase = coupon.minimumPurchase - subtotal;
        return {
            success: false,
            message: `Purchase for ₹${remainingPurchase.toLocaleString("en-IN")} more to avail the coupon.`
        };
    }

    if (coupon.discountType === "percentage") {
        discountAmount = Math.round((subtotal * coupon.discountValue) / 100);

        if (coupon.maximumDiscount && discountAmount > coupon.maximumDiscount)
            discountAmount = coupon.maximumDiscount;
    } else {
        discountAmount = coupon.discountValue;
    }

    discountAmount = Math.min(discountAmount, subtotal);

    return {
        success: true,
        couponCode,
        discountAmount
    };
};

export const generateOrderId = () => {
    return `VTQ-${crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
};

export const validateAddress = async (addressId, userId) => {
    const address = await Address.findOne({ _id: addressId, userId });

    if (!address) {
        return {
            success: false,
            message: "Please select a valid address."
        };
    }

    return {
        success: true,
        address
    };
};

export const validateCartItems = async (userId) => {
    const result = await getCart(userId);
    const { cartItems } = result;

    if (cartItems.length === 0) {
        return {
            success: false,
            message: "There are no items in your cart."
        };
    }

    const hasInactiveItems = cartItems.some((item) => !item.isActive);
    if (hasInactiveItems) {
        return {
            success: false,
            message: "One or more products are unavailable. Please remove them to continue."
        };
    }

    const hasInsufficientStock = cartItems.some((item) => item.quantity > item.variant.stock);
    if (hasInsufficientStock) {
        return {
            success: false,
            message: "One or more items exceed the available stock. Please update your cart."
        };
    }

    const hasInvalidQty = cartItems.some((item) => {
        return !Number.isInteger(item.quantity) || item.quantity <= 0;
    });
    if (hasInvalidQty) {
        return {
            success: false,
            message: "Invalid quantity."
        };
    }

    const orderItems = [];

    let subtotal = 0;
    let totalOfferSavings = 0;

    for (const item of cartItems) {
        const { product, variant } = item;

        orderItems.push({
            productId: product._id,
            variantId: variant._id,
            productName: product.name,
            color: variant.color,
            storage: variant.storage,
            quantity: item.quantity,
            imgUrl: variant.imgUrls[0],
            originalPrice: variant.price,
            offerDiscount: variant.discountAmount,
            orderedPrice: variant.finalPrice
        });

        subtotal += variant.finalPrice * item.quantity;
        totalOfferSavings += variant.discountAmount * item.quantity;
    }

    return {
        success: true,
        orderItems,
        subtotal,
        totalOfferSavings
    };
};

export const totalOrders = async (userId) => {
    return await Order.countDocuments({ userId });
};

export const getOrders = async (userId, skip, limit) => {
    return await Order.find({ userId }).skip(skip).limit(limit).sort({ createdAt: -1 });
};

export const getOrder = async (orderId, userId) => {
    const order = await Order.findOne({ orderId, userId });

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        };
    }

    const orderSummary = orderUtils.calculateOrderSummary(order);

    return {
        success: true,
        order,
        orderSummary
    };
};

export const getOrderItem = async (orderItemId, userId) => {
    const order = await Order.findOne({ "orderItems._id": orderItemId, userId });

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        };
    }

    const orderItem = order.orderItems.find((orderItem) => {
        return orderItem._id.toString() === orderItemId.toString();
    });

    if (!orderItem) {
        return {
            success: false,
            message: "Order item not found."
        };
    }

    return {
        success: true,
        order,
        orderItem
    };
};

export const postReturnItem = async (orderId, userId, orderItemId, reason, additionalDetails) => {
    const order = await Order.findOne({ _id: orderId, userId });

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        };
    }

    const orderItem = order.orderItems.find((orderItem) => {
        return orderItem._id.toString() === orderItemId.toString();
    });

    if (!orderItem) {
        return {
            success: false,
            message: "Order item not found."
        };
    }

    if (order.orderStatus !== "Delivered") {
        return {
            success: false,
            message: "Return is not available for undelivered items."
        };
    }

    if (orderItem.cancellationDetails?.cancelStatus === "Cancelled") {
        return {
            success: false,
            message: "Cancelled items cannot be returned."
        };
    }

    if (orderItem.returnDetails.returnStatus !== "Not Requested") {
        return {
            success: false,
            message: "A return has been already requested for the item."
        };
    }

    const sevenDays = 7 * 24 * 60 * 60 * 1000;

    if (!order.deliveredAt || Date.now() > order.deliveredAt.getTime() + sevenDays) {
        return {
            success: false,
            message: "The return window has expired or is unavailable."
        };
    }

    if (
        ![
            "Damaged or Defective",
            "Received Incorrect Item",
            "Performance Issues",
            "Changed My Mind"
        ].includes(reason)
    ) {
        return {
            success: false,
            message: "The reason for return is not valid."
        };
    }

    const itemPrice = orderItem.orderedPrice * orderItem.quantity;
    const refundAmount = Number((itemPrice - orderItem.discountAllocated).toFixed(2));

    orderItem.returnDetails = {
        returnStatus: "Requested",
        reason,
        additionalDetails,
        requestedAt: new Date(),
        refundAmount,
        refundStatus: "Pending"
    };

    await order.save();

    return {
        success: true,
        message: "Your return request has been submitted."
    };
};

export const getCancelItem = async (orderItemId, userId) => {
    const order = await Order.findOne({ "orderItems._id": orderItemId, userId });

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        };
    }

    const orderItem = order.orderItems.find((orderItem) => {
        return orderItem._id.toString() === orderItemId.toString();
    });

    if (!orderItem) {
        return {
            success: false,
            message: "Order item not found"
        };
    }

    return {
        success: true,
        order,
        orderItem
    };
};

export const postCancelItem = async (orderId, userId, orderItemId, reason) => {
    const session = await mongoose.startSession();

    try {
        let result;

        await session.withTransaction(async () => {
            const order = await Order.findOne({ _id: orderId, userId }).session(session);

            if (!order) {
                result = {
                    success: false,
                    message: "Order not found."
                };
                return;
            }

            const orderItem = order.orderItems.find((orderItem) => {
                return orderItem._id.toString() === orderItemId.toString();
            });

            if (!orderItem) {
                result = {
                    success: false,
                    message: "Order item not found."
                };
                return;
            }

            if (!["Confirmed", "Processing"].includes(order.orderStatus)) {
                result = {
                    success: false,
                    message: "Order items can only be cancelled before shipping."
                };
                return;
            }

            if (order.payment.paymentMethod !== "COD" && order.payment.paymentStatus !== "Paid") {
                result = {
                    success: false,
                    message: "Only paid online orders can be cancelled."
                };
                return;
            }

            if (orderItem.cancellationDetails.cancelStatus !== "Not Requested") {
                result = {
                    success: false,
                    message: "Cancellation has been already requested for this item."
                };
                return;
            }

            const validReasons = [
                "Ordered by Mistake",
                "Found a Better Price Elsewhere",
                "Delivery Is Taking Too Long",
                "Want to Change Color or Storage",
                "Changed My Mind"
            ];
            if (!validReasons.includes(reason)) {
                result = {
                    success: false,
                    message: "Invalid cancellation reason."
                };
                return;
            }

            let refundAmount = 0;

            const nonCancelledItems = order.orderItems.filter((item) => {
                return item.cancellationDetails?.cancelStatus !== "Cancelled";
            });

            const isLastNonCancelledItem = nonCancelledItems.length === 1;

            const paymentMethod = order.payment.paymentMethod;

            if (paymentMethod !== "COD") {
                const itemPrice = orderItem.orderedPrice * orderItem.quantity;
                refundAmount = itemPrice - (orderItem.discountAllocated ?? 0);

                if (isLastNonCancelledItem && paymentMethod !== "COD") {
                    refundAmount += order.shippingCharge ?? 0;
                }

                refundAmount = Number(refundAmount.toFixed(2));
            }

            orderItem.cancellationDetails = {
                cancelStatus: "Cancelled",
                reason,
                requestedAt: new Date(),
                refundAmount,
                refundStatus: paymentMethod === "COD" ? "Not Applicable" : "Completed"
            };

            await order.save({ session });

            const product = await Product.findById(orderItem.productId).session(session);

            if (!product) {
                throw new Error("Product not found.");
            }

            const variant = product.variants.find((variant) => {
                return variant._id.toString() === orderItem.variantId.toString();
            });

            if (!variant) {
                throw new Error("Product variant not found.");
            }

            variant.stock += orderItem.quantity;

            await product.save({ session });

            if (paymentMethod !== "COD" && refundAmount > 0) {
                let wallet = await Wallet.findOne({ userId }).session(session);

                if (!wallet) {
                    const [newWallet] = await Wallet.create([{ userId }], { session });

                    wallet = newWallet;
                }

                wallet.balance += refundAmount;

                await wallet.save({ session });

                await WalletTransaction.create(
                    [
                        {
                            walletId: wallet._id,
                            userId,
                            type: "Credit",
                            amount: refundAmount,
                            source: "Refund",
                            description: "Cancellation Refund",
                            status: "Completed"
                        }
                    ],
                    { session }
                );
            }

            result = {
                success: true,
                message: "Your order item is successfully cancelled."
            };
        });

        return result;
    } finally {
        await session.endSession();
    }
};

export const wishlistLength = async (userId) => {
    const wishlist = await Wishlist.findOne({ userId });
    return wishlist?.variants?.length ?? 0;
};

export const cartLength = async (userId) => {
    const cart = await Cart.findOne({ userId });
    return cart?.items?.length ?? 0;
};

export const getWallet = async (userId) => {
    return await Wallet.findOne({ userId });
};

export const getWalletTransactions = async (walletId, userId) => {
    return await WalletTransaction.find({ walletId, userId }).sort({ createdAt: -1 });
};

const redeemCoupon = async (couponId, userId, order_id, session, checkAvailability = true) => {
    const filter = {
        _id: couponId,
        $expr: {
            $or: [
                { $eq: [{ $ifNull: ["$usageLimit", null] }, null] },
                { $lt: [{ $ifNull: ["$usedCount", 0] }, "$usageLimit"] }
            ]
        }
    };

    if (checkAvailability) {
        const now = new Date();

        filter.isActive = true;
        filter.startDate = { $lte: now };
        filter.$or = [{ expiryDate: null }, { expiryDate: { $gt: now } }];
    }

    const coupon = await Coupon.findOneAndUpdate(
        filter,
        { $inc: { usedCount: 1 } },
        {
            new: true,
            session
        }
    );

    if (!coupon) throw new Error("The coupon is unavailable or its usage limit has been reached.");

    if (checkAvailability) {
        const couponUsage = await CouponUsage.countDocuments({ couponId, userId }).session(session);

        if (couponUsage >= coupon.perUserLimit) {
            throw new Error("You have reached the usage limit for this coupon.");
        }

        if (coupon.firstOrderOnly) {
            const existingOrder = await Order.exists({
                _id: { $ne: order_id },
                userId,
                orderStatus: { $ne: "Pending" }
            }).session(session);

            if (existingOrder)
                throw new Error("This coupon is only applicable for your first order.");
        }
    }

    await CouponUsage.create(
        [
            {
                couponId,
                userId,
                orderId: order_id
            }
        ],
        { session }
    );
};

export const placeOrder = async (orderData) => {
    const { discountAmount, couponId, userId, orderItems, totalPrice, paymentMethod } = orderData;

    const session = await mongoose.startSession();

    try {
        const order = await session.withTransaction(async () => {
            const order = await createOrder(orderData, session);

            if (couponId && discountAmount > 0) {
                await redeemCoupon(couponId, userId, order._id, session);
            }

            await updateStock(orderItems, session);

            const cartResult = await Cart.deleteOne({ userId }, { session });

            if (cartResult.deletedCount === 0) {
                throw new Error("Couldn't remove the cart items.");
            }

            if (paymentMethod === "Wallet") {
                await processWalletPayment(userId, totalPrice, order.orderId, session);
            }

            return order;
        });

        return order;
    } finally {
        await session.endSession();
    }
};

const createOrder = async (orderData, session) => {
    const {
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
        couponId,
        razorpayOrderId
    } = orderData;

    const [order] = await Order.create(
        [
            {
                orderId: generateOrderId(),
                userId,
                orderItems,
                subtotal,
                totalOfferSavings,
                shippingCharge,
                codCharge,
                couponId,
                discountAmount,
                totalPrice,
                shippingAddress,
                payment: {
                    paymentMethod,
                    paymentStatus: paymentMethod === "Wallet" ? "Paid" : "Pending",
                    razorpayOrderId
                }
            }
        ],
        { session }
    );

    return order;
};

const updateStock = async (orderItems, session) => {
    for (const item of orderItems) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
            throw new Error("Invalid quantity.");
        }

        const result = await Product.updateOne(
            {
                _id: item.productId,
                variants: {
                    $elemMatch: {
                        _id: item.variantId,
                        stock: { $gte: item.quantity }
                    }
                }
            },
            {
                $inc: { "variants.$.stock": -item.quantity }
            },
            { session }
        );

        if (result.modifiedCount === 0) {
            throw new Error("Insufficient stock.");
        }
    }
};

const processWalletPayment = async (userId, totalPrice, orderId, session) => {
    const wallet = await Wallet.findOne({ userId }).session(session);

    if (!wallet) {
        throw new Error("Wallet not found.");
    }

    if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
        throw new Error("Invalid payment amount.");
    }

    const result = await Wallet.updateOne(
        {
            _id: wallet._id,
            balance: { $gte: totalPrice }
        },
        {
            $inc: { balance: -totalPrice }
        },
        { session }
    );

    if (result.modifiedCount === 0) {
        throw new Error("Insufficient wallet balance.");
    }

    await WalletTransaction.create(
        [
            {
                walletId: wallet._id,
                userId,
                type: "Debit",
                amount: totalPrice,
                source: "Purchase",
                description: `Purchase of Order #${orderId}`,
                status: "Completed"
            }
        ],
        { session }
    );
};

export const createRazorpayOrder = async (totalPrice) => {
    if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
        throw new Error("Invalid payment amount.");
    }

    const totalAmount = Math.round(totalPrice * 100);

    const options = {
        amount: totalAmount,
        currency: "INR"
    };

    const razorpayOrder = await razorpay.orders.create(options);

    return razorpayOrder;
};

export const createPendingOrder = async (orderData) => {
    const { totalPrice } = orderData;

    const razorpayOrder = await createRazorpayOrder(totalPrice);

    const { id } = razorpayOrder;

    orderData.razorpayOrderId = id;

    const order = await createOrder(orderData);

    return { order, razorpayOrder };
};

export const verifyPayment = async (paymentData) => {
    const { userId, razorpay_payment_id, razorpay_order_id, razorpay_signature } = paymentData;

    const order = await Order.findOne({
        userId,
        "payment.razorpayOrderId": razorpay_order_id,
        "payment.paymentMethod": "Razorpay"
    });

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        };
    }

    const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${order.payment.razorpayOrderId}|${razorpay_payment_id}`)
        .digest("hex");

    if (typeof razorpay_signature !== "string" || !/^[a-fA-F0-9]{64}$/.test(razorpay_signature)) {
        return {
            success: false,
            message: "Invalid payment signature."
        };
    }

    const isValidSignature = crypto.timingSafeEqual(
        Buffer.from(expectedSignature, "hex"),
        Buffer.from(razorpay_signature, "hex")
    );

    if (!isValidSignature) {
        return {
            success: false,
            message: "Payment verification failed."
        };
    }

    const razorpayPayment = await razorpay.payments.fetch(razorpay_payment_id);

    const validationResult = validateRazorpayPayment(order, razorpayPayment);

    if (!validationResult.success) {
        return validationResult;
    }

    if (order.payment.paymentStatus === "Paid") {
        if (order.payment.transactionId !== razorpay_payment_id) {
            return {
                success: false,
                message: "Payment ID mismatch."
            };
        }

        return {
            success: true,
            orderId: order.orderId
        };
    }

    return await finalizeRazorpayOrder(order, razorpay_payment_id);
};

const finalizeRazorpayOrder = async (order, paymentId) => {
    const session = await mongoose.startSession();

    try {
        const result = await session.withTransaction(async () => {
            const updateResult = await Order.updateOne(
                {
                    _id: order._id,
                    orderStatus: "Pending",
                    "payment.paymentStatus": "Pending"
                },
                {
                    $set: {
                        orderStatus: "Confirmed",
                        "payment.paymentStatus": "Paid",
                        "payment.transactionId": paymentId
                    }
                },
                { session }
            );

            if (updateResult.modifiedCount === 0) {
                const existingOrder = await Order.findById(order._id).session(session);

                if (
                    existingOrder?.payment.paymentStatus === "Paid" &&
                    existingOrder?.payment.transactionId === paymentId
                ) {
                    return {
                        success: true,
                        orderId: existingOrder.orderId
                    };
                }

                throw new Error("Unable to finalize the order.");
            }

            await updateStock(order.orderItems, session);

            if (order.couponId && order.discountAmount > 0) {
                await redeemCoupon(order.couponId, order.userId, order._id, session, false);
            }

            await removePurchasedCartItems(order.userId, order.orderItems, session);

            return {
                success: true,
                orderId: order.orderId
            };
        });

        return result;
    } finally {
        await session.endSession();
    }
};

const removePurchasedCartItems = async (userId, orderItems, session) => {
    const cart = await Cart.findOne({ userId }).session(session);

    if (!cart) {
        return;
    }

    orderItems.forEach((orderItem) => {
        const cartItem = cart.items.find((cartItem) => {
            return orderItem.variantId.toString() === cartItem.variantId.toString();
        });

        if (!cartItem) {
            return;
        }

        cartItem.quantity -= orderItem.quantity;
    });

    cart.items = cart.items.filter((cartItem) => {
        return cartItem.quantity > 0;
    });

    await cart.save({ session });
};

export const validatePendingOrder = async (userId, orderId) => {
    const order = await Order.findOne({
        userId,
        orderId,
        "payment.paymentMethod": "Razorpay"
    });

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        };
    }

    if (order.payment.paymentStatus === "Paid") {
        return {
            success: false,
            alreadyPaid: true,
            message: "Payment is already completed."
        };
    }

    if (order.orderStatus !== "Pending" || order.payment.paymentStatus !== "Pending") {
        return {
            success: false,
            message: "This order is not eligible for payment retry."
        };
    }

    return {
        success: true,
        order
    };
};

export const retryPayment = async (userId, orderId) => {
    const result = await validatePendingOrder(userId, orderId);

    if (!result.success) {
        return result;
    }

    const { order } = result;
    const razorpayOrderId = order.payment.razorpayOrderId;

    const razorpayOrder = await razorpay.orders.fetch(razorpayOrderId);
    const razorpayPayments = await razorpay.orders.fetchPayments(razorpayOrderId);

    const hasRefundedPayment = razorpayPayments.items.some((item) => {
        return item.status === "refunded" || item.amount_refunded > 0;
    });

    if (hasRefundedPayment) {
        return {
            success: false,
            message: "A previous payment has been refunded. Please contact support."
        };
    }

    const capturedPayment = razorpayPayments.items.find((item) => {
        return item.status === "captured";
    });

    if (capturedPayment) {
        const validationResult = validateRazorpayPayment(order, capturedPayment);

        if (!validationResult.success) {
            return validationResult;
        }

        const finalizationResult = await finalizeRazorpayOrder(order, capturedPayment.id);

        return {
            ...finalizationResult,
            paymentRecovered: finalizationResult.success === true
        };
    }

    const hasPendingPayment = razorpayPayments.items.some((item) => {
        return item.status === "authorized" || item.status === "created";
    });

    if (hasPendingPayment) {
        return {
            success: false,
            message: "A previous payment is still being processed. Please try again later."
        };
    }

    const expectedAmount = Math.round(order.totalPrice * 100);

    if (razorpayOrder.id !== razorpayOrderId) {
        return {
            success: false,
            message: "Razorpay order mismatch."
        };
    }

    if (razorpayOrder.amount !== expectedAmount) {
        return {
            success: false,
            message: "Order amount mismatch."
        };
    }

    if (razorpayOrder.currency !== "INR") {
        return {
            success: false,
            message: "Invalid order currency."
        };
    }

    if (razorpayOrder.status !== "created" && razorpayOrder.status !== "attempted") {
        return {
            success: false,
            message: "This payment is not eligible for retry."
        };
    }

    if (razorpayOrder.amount_paid !== 0) {
        return {
            success: false,
            message: "A payment has already been made for this order."
        };
    }

    if (razorpayOrder.amount_due !== expectedAmount) {
        return {
            success: false,
            message: "Outstanding payment amount mismatch."
        };
    }

    const stockResult = await validateOrderStock(order.orderItems);

    if (!stockResult.success) {
        return stockResult;
    }

    if (order.couponId && order.discountAmount > 0) {
        const couponResult = await validateCoupon(order.couponId, order.userId);

        if (!couponResult.success) return couponResult;
    }

    return {
        success: true,
        paymentRecovered: false,
        orderId: order.orderId,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency
    };
};

const validateRazorpayPayment = (order, razorpayPayment) => {
    if (razorpayPayment.order_id !== order.payment.razorpayOrderId) {
        return {
            success: false,
            message: "Payment order mismatch."
        };
    }

    if (razorpayPayment.amount !== Math.round(order.totalPrice * 100)) {
        return {
            success: false,
            message: "Payment amount mismatch."
        };
    }

    if (razorpayPayment.currency !== "INR") {
        return {
            success: false,
            message: "Invalid payment currency."
        };
    }

    if (razorpayPayment.status !== "captured") {
        return {
            success: false,
            message: "Payment has not been captured."
        };
    }

    if (razorpayPayment.amount_refunded > 0) {
        return {
            success: false,
            message: "Payment has already been partially or fully refunded."
        };
    }

    return { success: true };
};

const validateOrderStock = async (orderItems) => {
    for (const item of orderItems) {
        const product = await Product.findOne({
            _id: item.productId,
            variants: {
                $elemMatch: {
                    _id: item.variantId,
                    stock: { $gte: item.quantity }
                }
            }
        });

        if (!product) {
            return {
                success: false,
                message: `Insufficient stock for ${item.productName}.`
            };
        }
    }

    return { success: true };
};
