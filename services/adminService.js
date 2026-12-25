const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Product = require('../src/models/Product');
const Order = require('../src/models/Order');
const Wallet = require('../src/models/Wallet');
const WalletTransaction = require('../src/models/WalletTransaction');
const Offer = require('../src/models/Offer');
const Coupon = require('../src/models/Coupon');
const CouponUsage = require('../src/models/CouponUsage');

const SequenceCounter = require('../src/models/Counter');

const bcrypt = require('bcrypt');

const fs = require('fs');
const path = require('path');

const mongoose = require('mongoose');
const Brand = require('../src/models/Brand');



exports.signin = async (body) => {

    const { email, password } = body;

    const user = await User.findOne({ email: email });

    if (!user) {
        return {
            success: false,
            message: "Invalid email or password"
        }
    }

    if (!email) {
        return {
            success: false,
            message: "Please enter your email address"
        }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return {
            success: false,
            message: "Please enter a valid email address"
        }
    }

    if (!password) {
        return {
            success: false,
            message: "Please enter your password"
        }
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
        return {
            success: false,
            message: "Please enter the correct password"
        }
    }

    if (user.role !== "admin") {
        return {
            success: false,
            message: "Invalid email or password"
        }
    }

    return {
        success: true,
        user: user
    }
}


exports.getCustomers = async (page = 1, search, status, registered) => {

    let filter = { role: "user" };

    if (search) {
        filter.$or = [
            {
                fullName: {
                    $regex: search,
                    $options: "i"
                }
            },
            {
                email: {
                    $regex: search,
                    $options: "i"
                }
            }
        ]
    }

    if (status === "blocked") {
        filter.isBlocked = true;
    }
    if (status === "unblocked") {
        filter.isBlocked = false;
    }

    if (registered === "this-month") {
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);
        filter.createdAt = {
            $gte: startOfMonth
        };
    }
    if (registered === "this-year") {
        const startOfYear = new Date();
        startOfYear.setMonth(0);
        startOfYear.setDate(1);
        startOfYear.setHours(0, 0, 0, 0);
        filter.createdAt = {
            $gte: startOfYear
        };
    }

    const limit = 5;
    const skip = (page - 1) * limit;

    const customers = await User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip).limit(limit)
        .lean();

    const userIds = customers.map(customer => customer._id);

    const customerStats = await Order.aggregate([
        {
            $match: {
                userId: { $in: userIds }
            }
        },
        {
            $group: {
                _id: "$userId",
                orders: { $sum: 1 },
                spend: { $sum: "$totalPrice" }
            }
        }
    ]);

    for (const customer of customers) {

        const stats = customerStats.find((stats) => {
            return stats._id.toString() === customer._id.toString();
        });

        customer.orders = stats?.orders ?? 0;
        customer.spend = stats?.spend ?? 0;
    }

    const totalCustomers = await User.countDocuments(filter);

    return {
        success: true,
        customers,
        totalCustomers,
        stats: [],
        pagination: {
            from: skip + 1,
            to: Math.min(skip + limit, totalCustomers),
            total: totalCustomers,
            currentPage: page,
            lastPage: Math.ceil(totalCustomers / limit)
        }
    }
}

exports.updateCustomerStatus = async (userId, isBlocked) => {

    await User.updateOne({ _id: userId }, { $set: { isBlocked: isBlocked } });

    return {
        success: true
    }
}


exports.getCategories = async (page, limit) => {

    const skip = (page - 1) * limit;

    const categories = await Category.find().sort({ createdAt: -1 }).skip(skip).limit(limit);

    const totalCategories = await Category.countDocuments();

    const activeCategories = await Category.countDocuments({ isActive: true });
    const inactiveCategories = await Category.countDocuments({ isActive: false });

    for (category of categories) {
        category.productCount = await Product.countDocuments({ categoryId: category._id });
    }

    const totalPages = Math.ceil(totalCategories / limit);

    return {
        categories,
        currentPage: page,
        totalPages,
        totalCategories,
        activeCategories,
        inactiveCategories,
    };
}

exports.AddCategory = async (body, file) => {

    const { name, description } = body;

    if (!name && !description) {
        return {
            success: false,
            message: "Please fill in all the fields."
        }
    }

    if (!name) {
        return {
            success: false,
            message: "Please enter a category name."
        }
    }

    if (!description) {
        return {
            success: false,
            message: "Please enter the category description."
        }
    }

    if (!file) {
        return {
            success: false,
            message: "Please upload the category image."
        }
    }

    const alreadyExists = await Category.findOne({ categoryName: { $regex: `^${name}$`, $options: 'i' } });

    if (alreadyExists) {
        return {
            success: false,
            message: "A category in the same name already exists."
        }
    }

    await Category.create({
        categoryName: name,
        description: description,
        imgUrl: `/uploads/${file.filename}`,
    })

    return {
        success: true,
        message: "Category added successfully."
    }
}

exports.editCategory = async (body, file) => {

    const { id, name, description, isVisible } = body;

    if (!name && !description) {
        return {
            success: false,
            message: "Please fill in all the fields."
        }
    }

    if (!name) {
        return {
            success: false,
            message: "Please enter a category name."
        }
    }

    if (!description) {
        return {
            success: false,
            message: "Please enter the category description."
        }
    }

    const category = await Category.findById(id);
    if (!category) {
        return {
            success: false,
            message: "Category not found."
        }
    }

    if (!category.imgUrl && !file) {
        return {
            success: false,
            message: "Please upload the category image."
        }
    }

    if (file) {
        await Category.updateOne({ _id: id }, { imgUrl: `/uploads/${file.filename}` });
    }

    const alreadyExists = await Category.findOne({ categoryName: { $regex: `^${name}$`, $options: 'i' }, _id: { $ne: id } });

    if (alreadyExists) {
        return {
            success: false,
            message: "A category with the same name already exists."
        }
    }

    await Category.updateOne({ _id: id }, { $set: { categoryName: name, description: description, isActive: isVisible === "on" } });

    return {
        success: true,
        message: "Category edited successfully"
    }
}

exports.toggleCategoryStatus = async (body) => {

    const { id, isActive } = body;

    await Category.updateOne({ _id: id }, { $set: { isActive } });

    return {
        success: true,
        message: "Category status updated successfully."
    }
}


exports.getProducts = async (
    page, limit, search, categoryFilter, statusFilter
) => {

    const searchQuery = {};

    if (search) {
        searchQuery.name = {
            $regex: search,
            $options: 'i'
        };
    }

    if (categoryFilter && categoryFilter !== 'all') {
        searchQuery.categoryId = categoryFilter;
    }

    const products = await Product.find(searchQuery)
        .populate('categoryId', 'categoryName')
        .sort({ createdAt: -1 })

    const inventory = [];

    products.forEach(product => {
        product.variants.forEach(variant => {
            inventory.push({ product, variant });
        });
    });

    let filteredInventory = inventory;

    if (statusFilter && statusFilter !== 'all') {
        filteredInventory = inventory.filter(item => {
            const stock = item.variant.stock;

            if (statusFilter === 'Out of Stock') {
                return stock === 0;
            }

            if (statusFilter === 'Low Stock') {
                return stock > 0 && stock <= 10;
            }

            if (statusFilter === 'In Stock') {
                return stock > 10;
            }

            return true;
        });
    }

    const totalItems = filteredInventory.length;
    const totalPages = Math.ceil(totalItems / limit);
    const skip = (page - 1) * limit;

    const paginatedInventory = filteredInventory.slice(skip, skip + limit);

    // Number of total products for the card
    const totalProducts = await Product.countDocuments();

    // allProducts -> to populate the edit product modal

    return {
        products: paginatedInventory,
        allProducts: products,
        currentPage: page,
        totalPages,
        totalItems,
        search,
        totalProducts
    }
}


exports.addProducts = async (body, files) => {

    const { name, description, highlights, categoryId, brandId, isActive } = body;

    const errors = {};

    if (!name) {
        errors.name = "Please enter a product name.";
    }

    if (!description) {
        errors.description = "Please enter a product description.";
    }

    if (!highlights || highlights.length < 3) {
        errors.highlights = "Please enter at least 3 product highlights.";
    }

    if (!categoryId) {
        errors.categoryId = "Please select a category.";
    }

    if (!brandId) {
        errors.brandId = "Please select a brand.";
    }

    const variants = body.variants || [];
    const formattedVariants = [];

    for (let idx = 0; idx < variants.length; idx++) {
        const variant = variants[idx];

        if (!variant) continue;

        if (!variant.color) {
            errors[`variant_${idx}_color`] = `Please enter a color for variant ${idx + 1}.`;
        }

        for (let j = 0; j < idx; j++) {
            if (variant.color === variants[j].color && variant.storage === variants[j].storage) {
                errors[`variant_${idx}_duplicate`] = "Variant with the same color and storage already exists.";
            }
        }

        // if (!variant.colorCode) {
        //     return {
        //         success: false,
        //         message: `Please select a color for variant ${idx + 1}`
        //     }
        // }

        if (!variant.storage) {
            errors[`variant_${idx}_storage`] = `Please enter storage for variant ${idx + 1}.`;
        }

        if (variant.stock === undefined || variant.stock === "") {
            errors[`variant_${idx}_stock`] = `Please enter stock for variant ${idx + 1}.`;
        }
        if (variant.stock < 0) {
            errors[`variant_${idx}_stock`] = `The stock quantity entered for variant ${idx + 1} is negative.`;
        }

        if (!variant.price) {
            errors[`variant_${idx}_price`] = `Please enter a price for variant ${idx + 1}.`;
        }
        if (variant.price < 0) {
            errors[`variant_${idx}_price`] = `The price entered for variant ${idx + 1} is negative.`;
        }

        const variantImages = files.filter(file => file.fieldname === `variantImages_${idx}[]`);
        if (variantImages.length < 4) {
            errors[`variant_${idx}_image`] = `Please upload at least four images for variant ${idx + 1}.`;
        }
        variantImages.map(file => file.filename);

        const hasVariantData = variant.color || variant.storage || variant.stock || variant.price || variantImages.length > 0;

        if (hasVariantData) {
            formattedVariants.push({
                color: variant.color,
                // colorCode: variant.colorCode,
                storage: variant.storage,
                stock: variant.stock,
                price: Number(variant.price),
                imgUrls: variantImages.map(file => `/uploads/${file.filename}`)
            });
        }
    }

    if (formattedVariants.length === 0) {
        errors.variant = "Please add at least one product variant.";
    }

    if (Object.keys(errors).length > 0) {
        return {
            success: false,
            errors
        };
    }

    await Product.create({
        name,
        description,
        highlights,
        isActive: isActive === "on",
        categoryId,
        brandId,
        variants: formattedVariants
    });

    return {
        success: true,
        message: "Product added successfully."
    }
}


exports.toggleVariantStatus = async (productId, variantId) => {

    const product = await Product.findById(productId);

    if (!product) {
        return {
            success: false,
            message: "Product not found."
        }
    }

    const variant = product.variants.find((variant) => {
        return variant._id.toString() === variantId.toString();
    });

    if (!variant) {
        return {
            success: false,
            message: "Variant not found."
        }
    }

    variant.isActive = !variant.isActive;

    await product.save();

    return {
        success: true,
        message: variant.isActive
            ? "Variant activated successfully."
            : "Variant deactivated successfully.",
        isActive: variant.isActive
    };
}


exports.editProduct = async (body, files) => {

    const { productId, name, description, highlights, categoryId, brandId, isActive } = body;

    const product = await Product.findById(productId);

    if (!product) {
        return {
            success: false,
            message: "Product not found."
        }
    }

    if (!name) {
        return {
            success: false,
            message: "Please enter a product name."
        }
    }

    if (!description) {
        return {
            success: false,
            message: "Please enter a product description."
        }
    }

    if (!highlights || highlights.length < 3) {
        return {
            success: false,
            message: "Please enter at least 3 product highlights."
        };
    }

    if (!categoryId) {
        return {
            success: false,
            message: "Please select a category."
        }
    }

    if (!brandId) {
        return {
            success: false,
            message: "Please select a brand."
        }
    }

    product.name = name;
    product.description = description;
    product.highlights = Array.isArray(highlights)
        ? highlights
        : [highlights];
    product.categoryId = categoryId;
    product.brandId = brandId;
    product.isActive = isActive === "on";

    const variants = body.variants || [];

    for (const variantData of variants) {

        for (const otherVariant of variants) {

            if (otherVariant.variantId === variantData.variantId) {
                continue;
            }

            if (variantData.color === otherVariant.color && variantData.storage === otherVariant.storage) {
                return {
                    success: false,
                    message: "A variant with the same color & storage already exists."
                };
            }
        }

        if (variantData.variantId) {

            const variant = product.variants.id(variantData.variantId);

            if (!variant) {
                return {
                    success: false,
                    message: "Variant not found."
                }
            }

            if (!variantData.color) {
                return {
                    success: false,
                    message: "Please enter a color for the variant."
                };
            }

            if (!variantData.storage) {
                return {
                    success: false,
                    message: "Please enter storage for the variant."
                };
            }

            if (variantData.stock === undefined || variantData.stock === "") {
                return {
                    success: false,
                    message: "Please enter stock for the variant."
                };
            }

            if (variantData.stock < 0) {
                return {
                    success: false,
                    message: "The stock entered for the variant is a negative number."
                }
            }

            if (variantData.price === undefined || variantData.price === "") {
                return {
                    success: false,
                    message: "Please enter a price for the variant."
                };
            }

            if (variantData.price < 0) {
                return {
                    success: false,
                    message: "The price entered for the variant is a negative number."
                }
            }

            variant.color = variantData.color;
            // variant.colorCode = variantData.colorCode;
            variant.storage = variantData.storage;
            variant.stock = Number(variantData.stock);
            variant.price = Number(variantData.price);
            variant.isActive = product.isActive;
        }
        else {
            const newVariant = product.variants.create({
                color: variantData.color,
                colorCode: variantData.colorCode,
                storage: variantData.storage,
                price: Number(variantData.price),
                stock: Number(variantData.stock),
                imgUrls: [],
                isActive: product.isActive
            });

            product.variants.push(newVariant);
            variantData.variantId = newVariant._id.toString();
        }
    };

    if (files && files.length > 0) {

        files.forEach((file) => {

            const match = file.fieldname.match(/^variantImages_(\d+)\[\]$/);

            if (!match) return;

            const variantIndex = Number(match[1]);
            const variantData = variants[variantIndex];

            if (!variantData) return;

            const variant = product.variants.id(variantData.variantId);

            if (!variant) return;

            const imgUrl = `/uploads/${file.filename}`;
            variant.imgUrls.push(imgUrl);
        });
    }

    if (body.removedVariantImages) {

        const removedImages = JSON.parse(body.removedVariantImages);

        removedImages.forEach((item) => {

            const variant = product.variants.id(item.variantId);

            if (!variant) return;

            variant.imgUrls = variant.imgUrls.filter(url => url !== item.imageUrl);
        });
    }

    await product.save();

    return {
        success: true,
        message: "Product edited successfully."
    };
}


exports.deleteProduct = async (id) => {

    const product = await Product.findById(id);

    if (!product) {
        return {
            success: false,
            message: "Product not found."
        }
    }

    const imgUrls = [];

    product.variants.forEach(variant => {
        variant.imgUrls.forEach(url => {
            imgUrls.push(url);
        })
    })

    await Product.findByIdAndDelete(id);

    imgUrls.forEach(imgUrl => {
        const fileName = path.basename(imgUrl);
        const filePath = path.join(__dirname, '../uploads/', fileName);

        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    });

    return {
        success: true,
        message: "Product deleted successfully."
    };
}


exports.getOrders = async (search, status, dateRange, page) => {

    let filter = {};

    if (search) {
        filter.$or = [
            {
                orderId: {
                    $regex: search,
                    $options: 'i'
                }
            },
            {
                "shippingAddress.fullName": {
                    $regex: search,
                    $options: 'i'
                }
            }
        ]
    }

    if (status !== "all") {
        filter.orderStatus = status;
    }

    if (dateRange === "today") {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);

        filter.createdAt = {
            $gte: today,
            $lt: tomorrow
        }
    }

    if (dateRange === "7days") {
        const sevenDays = new Date();
        sevenDays.setDate(sevenDays.getDate() - 6);
        sevenDays.setHours(0, 0, 0, 0);

        filter.createdAt = {
            $gte: sevenDays
        }
    }

    if (dateRange === "30days") {
        const thirtyDays = new Date();
        thirtyDays.setDate(thirtyDays.getDate() - 29);
        thirtyDays.setHours(0, 0, 0, 0);

        filter.createdAt = {
            $gte: thirtyDays
        }
    }

    if (dateRange === "3months") {
        const threeMonths = new Date();
        threeMonths.setMonth(threeMonths.getMonth() - 2);
        threeMonths.setDate(1);
        threeMonths.setHours(0, 0, 0, 0);

        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + 1);
        endDate.setDate(1)
        endDate.setHours(0, 0, 0, 0);

        filter.createdAt = {
            $gte: threeMonths,
            $lt: endDate
        }
    }

    if (dateRange === "this-year") {
        const thisYear = new Date();
        thisYear.setMonth(0);
        thisYear.setDate(1);
        thisYear.setHours(0, 0, 0, 0);

        filter.createdAt = {
            $gte: thisYear
        }
    }

    const totalOrders = await Order.countDocuments(filter);

    const limit = 10;

    const totalPages = Math.max(Math.ceil(totalOrders / limit), 1);

    const currentPage = Math.max(Math.min(page, totalPages), 1);

    const skip = (currentPage - 1) * limit;

    const orders = await Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit);

    const cardData = {
        confirmedOrders: await Order.countDocuments({ orderStatus: "Confirmed" }),
        processingOrders: await Order.countDocuments({ orderStatus: "Processing" }),
        shippedOrders: await Order.countDocuments({ orderStatus: "Shipped" }),
        deliveredOrders: await Order.countDocuments({ orderStatus: "Delivered" })
    }

    return {
        orders,
        totalOrders,
        totalPages,
        currentPage,
        cardData
    }
}


exports.getOrder = async (orderId) => {

    const order = await Order.findOne({ orderId });

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        }
    }

    const cancelledItems = order.orderItems.filter((item) => {
        return item.cancellationDetails?.cancelStatus === "Cancelled";
    });

    const activeItems = order.orderItems.filter((item) => {
        return item.cancellationDetails?.cancelStatus !== "Cancelled";
    });

    let cancelledAmount = 0;
    let cancellationRefundAmount = 0;
    let returnRefundAmount = 0;

    cancelledItems.forEach((item) => {
        cancelledAmount += (item.orderedPrice * item.quantity) - (item.discountAllocated ?? 0);
        if (item.cancellationDetails.refundStatus === "Completed") {
            cancellationRefundAmount += item.cancellationDetails.refundAmount ?? 0;
        }
    });

    activeItems.forEach((item) => {
        if (item.returnDetails?.returnStatus === "Completed" &&
            item.returnDetails?.refundStatus === "Completed"
        ) {
            returnRefundAmount += item.returnDetails.refundAmount ?? 0;
        }
    });

    const allItemsCancelled = activeItems.length === 0;

    const totalRefundAmount = cancellationRefundAmount + returnRefundAmount;

    const adjustedOrderTotal = order.totalPrice - cancelledAmount;
    const netOrderAmount = adjustedOrderTotal - returnRefundAmount;

    const orderSummary = {
        cancelledAmount: Number(cancelledAmount.toFixed(2)),
        cancellationRefundAmount: Number(cancellationRefundAmount.toFixed(2)),
        returnRefundAmount: Number(returnRefundAmount.toFixed(2)),
        totalRefundAmount: Number(totalRefundAmount.toFixed(2)),
        adjustedOrderTotal: Number(adjustedOrderTotal.toFixed(2)),
        netOrderAmount: Number(netOrderAmount.toFixed(2)),
        allItemsCancelled
    };

    return {
        success: true,
        order,
        orderSummary
    };
}


exports.generateInvoiceNumber = async (session) => {

    const currentYear = new Date().getFullYear();

    const counter = await SequenceCounter.findOneAndUpdate(
        { _id: `invoice-${currentYear}` },
        { $inc: { sequence: 1 } },
        {
            upsert: true,
            new: true,
            session
        }
    );

    const sequence = String(counter.sequence).padStart(5, "0");

    const invoiceNumber = `INV-${currentYear}-${sequence}`;

    return invoiceNumber;
}


exports.updateOrderStatus = async (orderId, newStatus) => {

    const session = await mongoose.startSession();

    try {
        return await session.withTransaction(async () => {

            const order = await Order.findOne({ orderId }).session(session);

            if (!order) {
                return {
                    success: false,
                    message: "Order not found."
                }
            }

            if (!["Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered"].includes(newStatus)) {
                return {
                    success: false,
                    message: "The status update is invalid."
                }
            }

            const allowedTransitions = {
                Confirmed: ["Processing"],
                Processing: ["Shipped"],
                Shipped: ["Out for Delivery", "Delivered"],
                "Out for Delivery": ["Delivered"],
                Delivered: []
            };

            const currentStatus = order.orderStatus;

            const allowedNextStatuses = allowedTransitions[currentStatus] ?? [];

            if (!allowedNextStatuses.includes(newStatus)) {
                return {
                    success: false,
                    message: "Invalid status transition."
                }
            }

            if (order.payment.paymentMethod !== "COD" &&
                order.payment.paymentStatus !== "Paid"
            ) {
                return {
                    success: false,
                    message: "Payment must be completed before processing the order."
                };
            }

            const activeItems = order.orderItems.filter((item) => {
                return item.cancellationDetails?.cancelStatus !== "Cancelled";
            });

            if (activeItems.length === 0) {
                return {
                    success: false,
                    message: "All items in this order have been cancelled."
                };
            }

            if (newStatus === "Shipped" && !order.invoice) {
                const includedItemIds = activeItems.map(item => item._id);

                const invoiceNumber = await exports.generateInvoiceNumber(session);

                order.invoice = {
                    invoiceNumber,
                    issuedAt: new Date(),
                    includedItemIds
                };
            }

            if (newStatus === "Delivered") {
                order.deliveredAt = new Date();

                if (order.payment.paymentMethod === "COD" &&
                    order.payment.paymentStatus === "Pending") {
                    order.payment.paymentStatus = "Paid"
                }
            }

            order.orderStatus = newStatus;

            await order.save({ session });

            return {
                success: true,
                message: "Order status updated successfully."
            };
        });
    }
    finally {
        await session.endSession();
    }
}


exports.getReturnOrders = async (
    search = "", status = "all", reason = "all", dateRange = "all", page = 1
) => {

    const statuses = ["Requested", "Approved", "Rejected", "Picked Up", "Received", "Completed"];

    const returnOrders = await Order.find({
        "orderItems.returnDetails.returnStatus": { $in: statuses }
    }).populate("userId", "fullName");

    const returnItems = returnOrders.flatMap((order) => {
        return order.orderItems.filter((orderItem) => {
            return statuses.includes(orderItem.returnDetails?.returnStatus);
        }).map(orderItem => ({
            ...orderItem.toObject(),
            orderId: order.orderId,
            user: order.userId
        }));
    });

    returnItems.sort((a, b) => {
        return new Date(b.returnDetails.requestedAt) - new Date(a.returnDetails.requestedAt);
    });

    const totalReturns = returnItems.length;

    const pendingReturns = returnItems.filter((item) => {
        return item.returnDetails.returnStatus === "Requested";
    }).length;

    const pickedReturns = returnItems.filter((item) => {
        return item.returnDetails.returnStatus === "Picked Up";
    }).length;

    const completedReturns = returnItems.filter((item) => {
        return item.returnDetails.returnStatus === "Completed"
            && item.returnDetails.refundStatus === "Completed";
    }).length;


    const cardData = {
        totalReturns,
        pendingReturns,
        pickedReturns,
        completedReturns
    };

    let filteredReturns = returnItems;

    if (typeof search === "string" && search.trim()) {

        const searchTerm = search.trim().toLowerCase();

        filteredReturns = filteredReturns.filter((item) => {
            return (
                item.orderId.toLowerCase().includes(searchTerm) ||
                item.user?.fullName?.toLowerCase().includes(searchTerm) ||
                item.productName.toLowerCase().includes(searchTerm)
            );
        });
    }

    if (statuses.includes(status)) {
        filteredReturns = filteredReturns.filter((item) => {
            return item.returnDetails.returnStatus === status;
        });
    }

    if (typeof reason === "string" && reason !== "all") {
        filteredReturns = filteredReturns.filter((item) => {
            return item.returnDetails.reason === reason;
        });
    }

    const now = new Date();

    let startDate;

    if (dateRange === "today") {
        startDate = new Date(now);
        startDate.setHours(0, 0, 0, 0);
    }

    if (dateRange === "7days") {
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 6);
        startDate.setHours(0, 0, 0, 0);
    }

    if (dateRange === "30days") {
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 29);
        startDate.setHours(0, 0, 0, 0);
    }

    if (startDate) {
        filteredReturns = filteredReturns.filter((item) => {
            const requestedAt = new Date(item.returnDetails.requestedAt);
            return requestedAt >= startDate && requestedAt <= now;
        });
    }

    const limit = 10;

    page = Number(page);
    if (!Number.isSafeInteger(page) || page < 1) {
        page = 1;
    }

    const total = filteredReturns.length;

    const totalPages = Math.max(1, Math.ceil(total / limit));

    const currentPage = Math.min(page, totalPages);

    const skip = (currentPage - 1) * limit;

    const paginatedReturns = filteredReturns.slice(skip, skip + limit);

    const from = total === 0 ? 0 : skip + 1;
    const to = skip + paginatedReturns.length;

    return {
        returnItems: paginatedReturns,
        cardData,
        pagination: {
            currentPage,
            totalPages,
            total,
            limit,
            from,
            to
        }
    };
}


exports.getReturnItem = async (itemId) => {

    const order = await Order.findOne({ "orderItems._id": itemId }).populate("userId");

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        }
    }

    const orderItem = order.orderItems.find((orderItem) => {
        return orderItem._id.toString() === itemId.toString();
    });

    if (!orderItem) {
        return {
            success: false,
            message: "Order item not found."
        }
    }

    return {
        success: true,
        order,
        orderItem
    };
}


exports.updateReturnStatus = async (itemId, status) => {

    if (!["Approved", "Rejected", "Picked Up", "Received", "Completed"].includes(status)) {
        return {
            success: false,
            message: "Invalid return status."
        };
    }

    const allowedTransitions = {
        "Requested": ["Approved", "Rejected"],
        "Rejected": [],
        "Approved": ["Picked Up", "Received", "Completed"],
        "Picked Up": ["Received", "Completed"],
        "Received": ["Completed"],
        "Completed": []
    }

    const order = await Order.findOne({ "orderItems._id": itemId });

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        }
    }

    const orderItem = order.orderItems.find((orderItem) => {
        return orderItem._id.toString() === itemId.toString();
    });

    if (!orderItem) {
        return {
            success: false,
            message: "Order item not found."
        }
    }

    const currentStatus = orderItem.returnDetails.returnStatus

    if (currentStatus == "Not Requested") {
        return {
            success: false,
            message: "Invalid request."
        }
    }

    const allowedNextStatuses = allowedTransitions[currentStatus];

    if (!allowedNextStatuses.includes(status)) {
        return {
            success: false,
            message: "Invalid status transition."
        }
    }

    orderItem.returnDetails.returnStatus = status;

    const variantId = orderItem.variantId;

    const product = await Product.findOne({ "variants._id": variantId });
    const variant = product.variants.find((variant) => {
        return variant._id.toString() === variantId.toString();
    });

    if (status === "Completed") {
        variant.stock += orderItem.quantity;
    }

    await product.save();

    await order.save();

    return {
        success: true,
        updatesStatus: status,
        message: `The return request has been successfully ${status}.`
    }
}


exports.updateRefundStatus = async (orderItemId, newStatus) => {

    const session = await mongoose.startSession();

    try {
        let result;

        await session.withTransaction(async () => {

            if (newStatus !== "Completed") {
                result = {
                    success: false,
                    message: "Invalid refund status."
                };
                return;
            }

            const order = await Order.findOne({ "orderItems._id": orderItemId }).session(session);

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

            if (!orderItem.returnDetails || orderItem.returnDetails.returnStatus !== "Completed") {
                result = {
                    success: false,
                    message: "Refund can only be processed after return completion."
                };
                return;
            }

            const currentStatus = orderItem.returnDetails.refundStatus;

            if (currentStatus === "Completed") {
                result = {
                    success: false,
                    message: "Refund for this item is already completed."
                };
                return;
            }

            orderItem.returnDetails.refundStatus = newStatus;

            await order.save({ session });

            const itemPrice = orderItem.orderedPrice * orderItem.quantity;
            const refundAmount = Number((itemPrice - orderItem.discountAllocated).toFixed(2));

            const userId = order.userId;

            let wallet = await Wallet.findOne({ userId }).session(session);

            if (!wallet) {
                const [newWallet] = await Wallet.create([{ userId }], { session });

                wallet = newWallet;
            }

            wallet.balance += refundAmount;

            await wallet.save({ session });

            await WalletTransaction.create([{
                walletId: wallet._id,
                userId,
                type: "Credit",
                amount: refundAmount,
                source: "Refund",
                description: "Return Refund",
                status: "Completed"
            }],
                { session }
            )

            result = {
                success: true,
                message: "Refund completed successfully."
            };
        });

        return result;
    }
    finally {
        await session.endSession();
    }
}


exports.getOffers = async ({ search, type, status, page }) => {

    const filter = {};

    if (["product", "category"].includes(type)) {
        filter.offerType = type;
    }

    const now = new Date();

    if (status === "Active") {
        filter.isActive = true;
        filter.startDate = { $lte: now };
        filter.endDate = { $gt: now };
    }
    if (status === "Scheduled") {
        filter.isActive = true;
        filter.startDate = { $gt: now };
    }
    if (status === "Inactive") {
        filter.isActive = false;
    }
    if (status === "Expired") {
        filter.isActive = true;
        filter.endDate = { $lte: now };
    }

    if (typeof search === "string" && search.trim()) {

        const searchTerm = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        const matchingProducts = await Product.find({
            name: { $regex: searchTerm, $options: "i" }
        }).select("_id");

        const matchingProductIds = matchingProducts.map(product => product._id);

        const matchingCategories = await Category.find({
            categoryName: { $regex: searchTerm, $options: "i" }
        }).select("_id");

        const matchingCategoryIds = matchingCategories.map(category => category._id);

        filter.$or = [
            { offerName: { $regex: searchTerm, $options: "i" } },
            { description: { $regex: searchTerm, $options: "i" } },
            { productIds: { $in: matchingProductIds } },
            { categoryIds: { $in: matchingCategoryIds } }
        ];
    }

    const requestedPage = Number(page);
    const validPage = Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const limit = 10;
    const totalOffers = await Offer.countDocuments(filter);
    const totalPages = Math.max(Math.ceil(totalOffers / limit), 1);
    const currentPage = Math.min(validPage, totalPages);
    const skip = (currentPage - 1) * limit;

    const offers = await Offer.find(filter)
        .populate("productIds", "name")
        .populate("categoryIds", "categoryName")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit);

    const categories = await Category.find({ isActive: true })
        .select("categoryName");


    const sevenDaysFromNow = new Date(
        now.getTime() + 7 * 24 * 60 * 60 * 1000
    );

    const allOffers = await Offer.countDocuments();

    const activeOffers = await Offer.countDocuments({
        isActive: true,
        startDate: { $lte: now },
        endDate: { $gt: now }
    });

    const scheduledOffers = await Offer.countDocuments({
        isActive: true,
        startDate: { $gt: now }
    });

    const endingSoon = await Offer.countDocuments({
        isActive: true,
        startDate: { $lte: now },
        endDate: {
            $gt: now,
            $lte: sevenDaysFromNow
        }
    });

    return {
        offers,
        categories,
        pagination: {
            currentPage,
            totalPages,
            total: totalOffers,
            limit
        },
        cardData: {
            totalOffers: allOffers,
            activeOffers,
            scheduledOffers,
            endingSoon
        }
    };
}


async function validateOfferOverlap({
    offerType, productIds, categoryIds, start, end, offerId = null
}) {

    const overlapFilter = {
        isActive: true,
        offerType,
        startDate: { $lt: end },
        endDate: { $gt: start }
    };

    if (offerType === "product") {
        overlapFilter.productIds = { $in: productIds };
    }

    if (offerType === "category") {
        overlapFilter.categoryIds = { $in: categoryIds };
    }

    if (offerId) {
        overlapFilter._id = { $ne: offerId };
    }

    const existingOffer = await Offer.exists(overlapFilter);

    if (existingOffer) {
        return {
            success: false,
            message: "An overlapping offer already exists."
        }
    }

    return { success: true };
}


exports.createOffer = async ({
    offerName, description, offerType, productIds, categoryIds, discountValue, maximumDiscount, startDate, endDate, isActive
}) => {

    const validationResult = await validateOffer({
        offerName,
        description,
        offerType,
        productIds,
        categoryIds,
        discountValue,
        maximumDiscount,
        startDate,
        endDate,
        isActive
    });

    if (!validationResult.success) {
        return {
            success: false,
            message: validationResult.message
        };
    }

    const { start, end } = validationResult;

    await Offer.create({
        offerName: offerName.trim(),
        description: description.trim(),
        offerType,
        productIds,
        categoryIds,
        discountValue,
        maximumDiscount,
        startDate: start,
        endDate: end,
        isActive
    });

    return {
        success: true
    };
}


function isValidCalendarDate(value) {
    if (typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);

    return Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}


async function validateOffer({
    offerName, description, offerType, productIds, categoryIds, discountValue, maximumDiscount, startDate, endDate, isActive
}, offerId = null) {

    if (!offerName || !description || !offerType || !discountValue || !startDate || !endDate) {
        return {
            success: false,
            message: "Please fill in all required fields."
        }
    }

    if (typeof isActive !== "boolean") {
        return {
            success: false,
            message: "Invalid offer activation status."
        }
    }

    if (typeof offerName !== "string" || !offerName.trim()) {
        return {
            success: false,
            message: "Offer name is required."
        }
    }

    if (typeof description !== "string" || !description.trim()) {
        return {
            success: false,
            message: "Description is required."
        }
    }

    if (!["product", "category"].includes(offerType)) {
        return {
            success: false,
            message: "Incorrect offer type."
        }
    }

    if (!Array.isArray(productIds) || !Array.isArray(categoryIds)) {
        return {
            success: false,
            message: "Product and category IDs must be arrays."
        }
    }

    if (offerType === "product") {

        if (productIds.length === 0) {
            return {
                success: false,
                message: "Please select at least one product."
            }
        }

        if (categoryIds.length !== 0) {
            return {
                success: false,
                message: "Category IDs are not allowed for product offers."
            }
        }

        const hasValidIds = productIds.every((id) => {
            return mongoose.isObjectIdOrHexString(id);
        });

        if (!hasValidIds) {
            return {
                success: false,
                message: "Contains invalid product IDs."
            };
        }

        const stringIds = productIds.map(id => id.toString().toLowerCase());

        const uniqueIds = new Set(stringIds);

        if (uniqueIds.size !== productIds.length) {
            return {
                success: false,
                message: "Contains duplicate product IDs."
            };
        }

        const activeProductCount = await Product.countDocuments({
            _id: {
                $in: productIds
            },
            isActive: true
        });

        if (activeProductCount !== productIds.length) {
            return {
                success: false,
                message: "One or more selected products do not exist or are inactive."
            };
        }
    }

    if (offerType === "category") {

        if (categoryIds.length === 0) {
            return {
                success: false,
                message: "Please select at least one category."
            };
        }

        if (productIds.length !== 0) {
            return {
                success: false,
                message: "Product IDs are not allowed for category offers."
            };
        }

        const hasValidIds = categoryIds.every((id) => {
            return mongoose.isObjectIdOrHexString(id);
        });

        if (!hasValidIds) {
            return {
                success: false,
                message: "Contains invalid id(s)."
            };
        }

        const stringIds = categoryIds.map(id => id.toString().toLowerCase());

        const uniqueIds = new Set(stringIds);

        if (uniqueIds.size !== categoryIds.length) {
            return {
                success: false,
                message: "Contains duplicate category IDs."
            };
        }

        const activeCategoryCount = await Category.countDocuments({
            _id: {
                $in: categoryIds
            },
            isActive: true
        });

        if (activeCategoryCount !== categoryIds.length) {
            return {
                success: false,
                message: "One or more selected categories do not exist or are inactive."
            };
        }
    }

    if (maximumDiscount != null) {

        if (!Number.isFinite(maximumDiscount) || maximumDiscount <= 0) {
            return {
                success: false,
                message: "Invalid maximum discount amount."
            };
        }
    }

    if (!Number.isFinite(discountValue)
        || discountValue <= 0
        || discountValue >= 100) {
        return {
            success: false,
            message: "invalid discount value."
        };
    }

    if (!isValidCalendarDate(startDate) ||
        !isValidCalendarDate(endDate)) {
        return {
            success: false,
            message: "Invalid offer dates."
        };
    }

    const now = new Date();
    const start = new Date(`${startDate}T00:00:00+05:30`);
    const end = new Date(`${endDate}T00:00:00+05:30`);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return {
            success: false,
            message: "Invalid offer dates."
        };
    }

    end.setTime(end.getTime() + 24 * 60 * 60 * 1000);

    if (end <= now) {
        return {
            success: false,
            message: "Offer end date must be in the future."
        }
    }

    if (end <= start) {
        return {
            success: false,
            message: "End date cannot be earlier than the start date."
        };
    }

    if (isActive) {

        const overlapValidation = await validateOfferOverlap({
            offerType, productIds, categoryIds, start, end, offerId
        });

        if (!overlapValidation.success) {
            return {
                success: false,
                message: overlapValidation.message
            };
        }
    }

    return {
        success: true,
        start,
        end
    };
}


exports.editOffer = async ({
    offerName, description, offerType, productIds, categoryIds, discountValue, maximumDiscount, startDate, endDate, isActive
}, offerId) => {

    if (!mongoose.isObjectIdOrHexString(offerId)) {
        return {
            success: false,
            message: "Invalid offer ID."
        };
    }

    const offer = await Offer.findById(offerId);

    if (!offer) {
        return {
            success: false,
            message: "Offer not found."
        };
    }

    const validationResult = await validateOffer({
        offerName,
        description,
        offerType,
        productIds,
        categoryIds,
        discountValue,
        maximumDiscount,
        startDate,
        endDate,
        isActive
    }, offerId);

    if (!validationResult.success) {
        return {
            success: false,
            message: validationResult.message
        };
    }

    const { start, end } = validationResult;

    offer.offerName = offerName.trim();
    offer.description = description.trim();
    offer.offerType = offerType;
    offer.productIds = productIds;
    offer.categoryIds = categoryIds;
    offer.discountValue = discountValue;
    offer.maximumDiscount = maximumDiscount ?? undefined;
    offer.startDate = start;
    offer.endDate = end;
    offer.isActive = isActive;

    await offer.save();

    return { success: true };
}



exports.toggleOfferStatus = async (offerId, isActive) => {

    if (!mongoose.isObjectIdOrHexString(offerId)) {
        return {
            success: false,
            message: "Invalid offer ID."
        };
    }

    if (typeof isActive !== "boolean") {
        return {
            success: false,
            message: "Invalid offer activation status."
        }
    }

    const offer = await Offer.findById(offerId);

    if (!offer) {
        return {
            success: false,
            message: "Offer not found."
        };
    }

    const {
        startDate: start,
        endDate: end,
        productIds,
        categoryIds,
        offerType
    } = offer;

    const now = new Date();


    if (isActive) {

        if (end <= now) {
            return {
                success: false,
                message: "Offer end date must be in the future."
            }
        }

        if (end <= start) {
            return {
                success: false,
                message: "End date cannot be earlier than the start date."
            };
        }

        if (offerType === "product") {
            const activeProductCount = await Product.countDocuments({
                _id: {
                    $in: productIds
                },
                isActive: true
            });

            if (activeProductCount !== productIds.length) {
                return {
                    success: false,
                    message: "One or more selected products do not exist or are inactive."
                };
            }
        }

        if (offerType === "category") {
            const activeCategoryCount = await Category.countDocuments({
                _id: {
                    $in: categoryIds
                },
                isActive: true
            });

            if (activeCategoryCount !== categoryIds.length) {
                return {
                    success: false,
                    message: "One or more selected categories do not exist or are inactive."
                };
            }
        }

        const overlapValidation = await validateOfferOverlap({
            offerType, productIds, categoryIds, start, end, offerId
        });

        if (!overlapValidation.success) {
            return {
                success: false,
                message: overlapValidation.message
            };
        }
    }

    offer.isActive = isActive;

    await offer.save();

    return { success: true };
}


exports.deleteOffer = async (offerId) => {

    if (!mongoose.isObjectIdOrHexString(offerId)) {
        return {
            success: false,
            message: "Invalid offer ID."
        };
    }

    const deletedOffer = await Offer.findByIdAndDelete(offerId);

    if (!deletedOffer) {
        return {
            success: false,
            message: "Offer not found."
        };
    }

    return { success: true };
}



exports.searchOfferProducts = async (q, page) => {

    const filter = { isActive: true };

    if (typeof q !== "string") {
        return {
            success: false,
            message: "Search query must be a string."
        };
    }

    if (q.trim()) {

        const searchTerm = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        filter.name = {
            $regex: searchTerm,
            $options: "i"
        };
    }

    const requestedPage = Number(page);
    const validPage = Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage : 1;

    const limit = 10;
    const totalProducts = await Product.countDocuments(filter);
    const totalPages = Math.max(Math.ceil(totalProducts / limit), 1);
    const currentPage = Math.min(validPage, totalPages);
    const skip = (currentPage - 1) * limit;

    const matchingProducts = await Product.find(filter).select("name")
        .sort({ name: 1, _id: 1 })
        .skip(skip).limit(limit);


    return {
        success: true,
        products: matchingProducts,
        pagination: {
            currentPage,
            totalPages,
            total: totalProducts,
            limit
        }
    };
}


exports.getCoupons = async (search, status, type, page) => {

    const filter = {};

    const now = new Date();

    if (typeof search === "string" && search.trim()) {

        filter.$or = [
            { couponCode: { $regex: search, $options: "i" } },
            { description: { $regex: search, $options: "i" } }
        ]
    }

    if (["flat", "percentage"].includes(type)) filter.discountType = type;

    if (status === "Active") {
        filter.isActive = true;
        filter.startDate = { $lte: now };
        filter.$and = [
            {
                $or: [
                    { expiryDate: null },
                    { expiryDate: { $gt: now } }
                ]
            }
        ]
    }
    else if (status === "Scheduled") {
        filter.isActive = true;
        filter.startDate = { $gt: now };
        filter.$and = [
            {
                $or: [
                    { expiryDate: null },
                    { expiryDate: { $gt: now } }
                ]
            }
        ]
    }
    else if (status === "Inactive") {
        filter.isActive = false;
        filter.$and = [
            {
                $or: [
                    { expiryDate: null },
                    { expiryDate: { $gt: now } }
                ]
            }
        ]
    }
    else if (status === "Expired") {
        filter.expiryDate = { $lte: now };
    }

    const limit = 10;

    page = Number(page);
    if (!Number.isSafeInteger(page) || page < 1) page = 1;

    const totalCoupons = await Coupon.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(totalCoupons / limit));

    const currentPage = Math.min(page, totalPages);
    const skip = (currentPage - 1) * limit;

    const coupons = await Coupon.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip).limit(limit)
        .lean();

    const sevenDaysFromNow = new Date(now);
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    const cardData = await Coupon.aggregate([
        {
            $group: {
                _id: null,
                totalCoupons: { $sum: 1 },
                activeCoupons: {
                    $sum: {
                        $cond: {
                            if: {
                                $and: [
                                    { $eq: ["$isActive", true] },
                                    { $lte: ["$startDate", now] },
                                    {
                                        $or: [
                                            { $eq: [{ $ifNull: ["$expiryDate", null] }, null] },
                                            { $gt: ["$expiryDate", now] }
                                        ]
                                    }
                                ]
                            },
                            then: 1,
                            else: 0
                        }
                    }
                },
                totalRedemptions: { $sum: "$usedCount" },
                expiringSoon: {
                    $sum: {
                        $cond: {
                            if: {
                                $and: [
                                    { $eq: ["$isActive", true] },
                                    { $lte: ["$startDate", now] },
                                    { $gt: ["$expiryDate", now] },
                                    { $lte: ["$expiryDate", sevenDaysFromNow] }
                                ]
                            },
                            then: 1,
                            else: 0
                        }
                    }
                }
            }
        }
    ]);

    const summary = cardData[0] ?? {
        totalCoupons: 0,
        activeCoupons: 0,
        totalRedemptions: 0,
        expiringSoon: 0
    }

    return {
        coupons,
        cardData: summary,
        pagination: {
            currentPage,
            totalPages,
            total: totalCoupons,
            limit
        }
    };
}


const validateCouponData = (data) => {

    const { couponCode, description, discountType, discountValue,
        minimumPurchase, maximumDiscount, usageLimit, perUserLimit,
        startDate, expiryDate, firstOrderOnly, isActive
    } = data;

    if (typeof couponCode !== "string" ||
        !/^[A-Z0-9_-]+$/.test(couponCode.trim().toUpperCase())
    ) {
        return {
            success: false,
            message: "Please enter a valid coupon code."
        };
    }

    if (description != null && typeof description !== "string") {
        return {
            success: false,
            message: "Invalid coupon description."
        };
    }

    if (!["flat", "percentage"].includes(discountType)) {
        return {
            success: false,
            message: "Invalid discount type."
        };
    }

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
        return {
            success: false,
            message: "Discount value must be greater than zero."
        };
    }

    if (discountType === "percentage" && discountValue > 100) {
        return {
            success: false,
            message: "Percentage discount cannot exceed 100%."
        }
    }

    if (!Number.isFinite(minimumPurchase) || minimumPurchase < 0) {
        return {
            success: false,
            message: "Minimum purchase amount must be a non-negative number."
        };
    }

    if (discountType === "percentage" && maximumDiscount !== null &&
        (!Number.isFinite(maximumDiscount) || maximumDiscount <= 0)) {
        return {
            success: false,
            message: "Maximum discount must be greater than zero."
        };
    }

    if (usageLimit !== null &&
        (!Number.isSafeInteger(usageLimit) || usageLimit <= 0)) {
        return {
            success: false,
            message: "Usage limit must be a positive integer."
        };
    }

    if (!Number.isSafeInteger(perUserLimit) ||
        perUserLimit < 1 ||
        perUserLimit > (usageLimit ?? Infinity)
    ) {
        return {
            success: false,
            message: "Per-user limit must be a positive integer and cannot exceed the total usage limit."
        };
    }

    if (!isValidCalendarDate(startDate)) {
        return {
            success: false,
            message: "Please enter a valid start date."
        };
    }

    if (expiryDate != null &&
        (!isValidCalendarDate(expiryDate) || expiryDate < startDate)) {
        return {
            success: false,
            message: "Expiry date must not be before the start date."
        };
    }

    if (typeof firstOrderOnly !== "boolean") {
        return {
            success: false,
            message: "Invalid first-order restriction."
        };
    }

    if (typeof isActive !== "boolean") {
        return {
            success: false,
            message: "Invalid coupon status."
        };
    }

    const parsedStartDate = new Date(`${startDate}T00:00:00+05:30`);

    let parsedExpiryDate = null;

    if (expiryDate != null) {
        parsedExpiryDate = new Date(`${expiryDate}T00:00:00+05:30`);
        parsedExpiryDate.setUTCDate(parsedExpiryDate.getUTCDate() + 1);
    }

    return {
        success: true,
        data: {
            couponCode: couponCode.trim().toUpperCase(),
            description: description?.trim() ?? "",
            discountType,
            discountValue,
            minimumPurchase,
            maximumDiscount: discountType === "percentage"
                ? (maximumDiscount ?? null)
                : null,
            usageLimit: usageLimit ?? null,
            perUserLimit,
            startDate: parsedStartDate,
            expiryDate: parsedExpiryDate,
            firstOrderOnly,
            isActive
        }
    };
}


exports.createCoupon = async (data) => {

    const result = validateCouponData(data);

    if (!result.success) {
        return result;
    }

    const { data: validatedData } = result;

    const duplicateCoupon = await Coupon.exists({ couponCode: validatedData.couponCode });

    if (duplicateCoupon) {
        return {
            success: false,
            message: "A coupon with the same code already exists."
        };
    }

    try {
        await Coupon.create(validatedData);
    }
    catch (err) {
        if (err.code === 11000) {
            return {
                success: false,
                message: "A coupon with the same code already exists."
            };
        }

        throw err;
    }

    return {
        success: true,
        message: "Coupon created successfully."
    };
}


const formatDate = (date) => {
    return date.toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata"
    });
}


exports.editCoupon = async (couponId, data) => {

    if (!mongoose.isValidObjectId(couponId)) {
        return {
            success: false,
            message: "Invalid coupon ID."
        };
    }

    const result = validateCouponData(data);

    if (!result.success) {
        return result;
    }

    const { data: validatedData } = result;

    const coupon = await Coupon.findById(couponId);

    if (!coupon) {
        return {
            success: false,
            message: "Coupon not found."
        };
    }

    const duplicateCoupon = await Coupon.exists({
        _id: { $ne: couponId },
        couponCode: validatedData.couponCode
    });

    if (duplicateCoupon) {
        return {
            success: false,
            message: "A coupon with the same code already exists."
        };
    }

    if (validatedData.usageLimit !== null &&
        validatedData.usageLimit < coupon.usedCount
    ) {
        return {
            success: false,
            message: "Usage limit cannot be less than the existing redemption count."
        }
    }

    const existingOrder = await Order.exists({ couponId });
    const isRestricted = coupon.usedCount > 0 || Boolean(existingOrder);

    if (isRestricted) {
        if (coupon.couponCode !== validatedData.couponCode ||
            coupon.discountType !== validatedData.discountType ||
            coupon.discountValue !== validatedData.discountValue ||
            coupon.minimumPurchase !== validatedData.minimumPurchase ||
            (coupon.maximumDiscount ?? null) !== (validatedData.maximumDiscount ?? null) ||
            coupon.perUserLimit !== validatedData.perUserLimit ||
            (coupon.firstOrderOnly ?? false) !== (validatedData.firstOrderOnly)
        ) {
            return {
                success: false,
                message: "Discount rules cannot be modified once a coupon has been used."
            }
        }

        if (formatDate(coupon.startDate) !== formatDate(validatedData.startDate)) {
            return {
                success: false,
                message: "Start date cannot be modified once a coupon has been used."
            }
        }

        coupon.description = validatedData.description;
        coupon.usageLimit = validatedData.usageLimit;
        coupon.expiryDate = validatedData.expiryDate;
        coupon.isActive = validatedData.isActive;
    }
    else {
        Object.assign(coupon, validatedData);
    }

    try {
        coupon.$where = {
            $expr: {
                $eq: [{ $ifNull: ["$usedCount", 0] }, coupon.usedCount ?? 0]
            }
        };

        await coupon.save();
    }
    catch (err) {
        if (err.code === 11000) {
            return {
                success: false,
                message: "A coupon with the same code already exists."
            };
        }

        if (err.name === "DocumentNotFoundError") {
            return {
                success: false,
                message: "The coupon has changed. Please refresh and try again."
            };
        }

        throw err;
    }

    return {
        success: true,
        message: "Coupon edited successfully."
    };
}


exports.toggleCouponStatus = async (couponId, isActive) => {

    if (!mongoose.isValidObjectId(couponId)) {
        return {
            success: false,
            message: "Invalid coupon ID."
        };
    }

    if (typeof isActive !== "boolean") {
        return {
            success: false,
            message: "Invalid coupon status."
        };
    }

    const coupon = await Coupon.findByIdAndUpdate(couponId, { isActive });

    if (!coupon) {
        return {
            success: false,
            message: "Coupon not found."
        };
    }

    return {
        success: true,
        message: isActive
            ? "Coupon activated successfully."
            : "Coupon deactivated successfully."
    };
}


exports.deleteCoupon = async (couponId) => {

    if (!mongoose.isValidObjectId(couponId)) {
        return {
            success: false,
            message: "Invalid coupon ID."
        };
    }

    const coupon = await Coupon.findById(couponId);

    if (!coupon) {
        return {
            success: false,
            message: "Coupon not found."
        };
    }

    if ((coupon.usedCount ?? 0) > 0) {
        return {
            success: false,
            message: "This coupon has already been redeemed."
        };
    }

    const existingOrder = await Order.exists({ couponId });
    const couponUsage = await CouponUsage.exists({ couponId });

    if (existingOrder || couponUsage) {
        return {
            success: false,
            message: "This coupon is already associated with one or more order."
        };
    }

    const deletedCoupon = await Coupon.findOneAndDelete({
        _id: couponId,
        $or: [
            { usedCount: 0 },
            { usedCount: null }
        ]
    });

    if (!deletedCoupon) {
        return {
            success: false,
            message: "The coupon could not be deleted."
        };
    }

    return {
        success: true,
        message: "Coupon deleted successfully."
    };
}


exports.getBrands = async (search, status, page) => {

    const filter = {};

    if (typeof search === "string" && search.trim()) {
        const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        filter.$or = [
            { name: { $regex: escapedSearch, $options: "i" } },
            { description: { $regex: escapedSearch, $options: "i" } }
        ];
    }

    if (status === "Active") {
        filter.isActive = true;
    }
    else if (status === "Inactive") {
        filter.isActive = false;
    }

    page = Number(page);

    if (!Number.isSafeInteger(page) || page <= 0) {
        page = 1;
    }

    const limit = 10;

    const matchingBrands = await Brand.countDocuments(filter);

    const totalPages = Math.max(Math.ceil(matchingBrands / limit), 1);
    const currentPage = Math.min(page, totalPages);
    const skip = (currentPage - 1) * limit;

    const result = await Brand.aggregate([
        {
            $facet: {
                brands: [
                    {
                        $match: filter
                    },
                    {
                        $sort: { createdAt: -1, _id: -1 }
                    },
                    {
                        $skip: skip
                    },
                    {
                        $limit: limit
                    },
                    {
                        $lookup: {
                            from: "products",
                            localField: "_id",
                            foreignField: "brandId",
                            as: "product"
                        }
                    },
                    {
                        $addFields: {
                            totalProducts: { $size: "$product" }
                        }
                    },
                    {
                        $project: {
                            product: 0
                        }
                    }
                ],
                cardData: [
                    {
                        $group: {
                            _id: null,
                            totalBrands: { $sum: 1 },
                            activeBrands: {
                                $sum: {
                                    $cond: {
                                        if: { $eq: ["$isActive", true] },
                                        then: 1,
                                        else: 0
                                    }
                                }
                            },
                            inactiveBrands: {
                                $sum: {
                                    $cond: {
                                        if: { $eq: ["$isActive", false] },
                                        then: 1,
                                        else: 0
                                    }
                                }
                            }
                        }
                    }
                ]
            }
        }
    ]);

    const { brands, cardData } = result[0];

    const summaryData = {
        totalBrands: cardData[0]?.totalBrands ?? 0,
        activeBrands: cardData[0]?.activeBrands ?? 0,
        inactiveBrands: cardData[0]?.inactiveBrands ?? 0
    };

    return {
        brands,
        cardData: summaryData,
        pagination: {
            currentPage,
            totalPages,
            total: matchingBrands,
            limit
        }
    };
}


exports.createBrand = async (body, file) => {

    const { name, description = "" } = body;

    if (typeof name !== "string" || !name.trim()) {
        return {
            success: false,
            message: "Please enter a valid brand name."
        };
    }

    if (typeof description !== "string" || !description.trim()) {
        return {
            success: false,
            message: "Invalid brand description."
        };
    }

    if (!file) {
        return {
            success: false,
            message: "Please upload a brand logo."
        };
    }

    const existingBrand = await Brand.exists({ name: name.trim() })
        .collation({ locale: "en", strength: 2 });

    if (existingBrand) {
        return {
            success: false,
            message: "A brand with the same name already exists."
        };
    }

    try {
        await Brand.create({
            name: name.trim(),
            description: description.trim(),
            logoUrl: `/uploads/${file.filename}`
        });
    }
    catch (err) {
        if (err.code === 11000) {
            return {
                success: false,
                message: "A brand with the same name already exists."
            };
        }

        throw err;
    }

    return {
        success: true,
        message: "Created brand successfully."
    };
}


exports.editBrand = async (brandId, body, file) => {

    if (!mongoose.isValidObjectId(brandId)) {
        return {
            success: false,
            message: "Invalid Brand ID."
        };
    }

    const { name, description = "" } = body;

    if (typeof name !== "string" || !name.trim()) {
        return {
            success: false,
            message: "Please enter a valid brand name."
        };
    }

    if (typeof description !== "string" || !description.trim()) {
        return {
            success: false,
            message: "Invalid brand description."
        };
    }

    const duplicateBrand = await Brand.exists({
        _id: { $ne: brandId },
        name: name.trim(),
    }).collation({
        locale: "en",
        strength: 2
    });

    if (duplicateBrand) {
        return {
            success: false,
            message: "A brand with the same name already exists."
        };
    }

    const brand = await Brand.findById(brandId);

    if (!brand) {
        return {
            success: false,
            message: "Brand not found."
        };
    }

    brand.name = name.trim();
    brand.description = description.trim();

    if (file) brand.logoUrl = `/uploads/${file.filename}`;

    try {
        await brand.save();
    }
    catch (err) {
        if (err.code === 11000) {
            return {
                success: false,
                message: "A brand with the same name already exists."
            };
        }

        throw err;
    }

    return {
        success: true,
        message: "Brand edited successfully."
    };
}


exports.toggleBrandStatus = async (brandId, isActive) => {

    if (!mongoose.isValidObjectId(brandId)) {
        return {
            success: false,
            message: "Invalid brand ID."
        };
    }

    if (typeof isActive !== "boolean") {
        return {
            success: false,
            message: "Invalid brand status."
        };
    }

    const brand = await Brand.findByIdAndUpdate(
        brandId,
        { isActive }
    );

    if (!brand) {
        return {
            success: false,
            message: "Brand not found."
        };
    }

    return {
        success: true,
        message: isActive
            ? "Brand activated successfully."
            : "Brand deactivated successfully."
    };
}


exports.deleteBrand = async (brandId) => {

    if (!mongoose.isValidObjectId(brandId)) {
        return {
            success: false,
            message: "Invalid brand ID."
        };
    }

    const existingProduct = await Product.exists({ brandId });

    if (existingProduct) {
        return {
            success: false,
            message: "This brand has associated products and cannot be deleted. You can deactivate it instead."
        };
    }

    const deletedBrand = await Brand.findByIdAndDelete(brandId);

    if (!deletedBrand) {
        return {
            success: false,
            message: "Brand not found."
        };
    }

    return {
        success: true,
        message: "Brand deleted successfully."
    };
}