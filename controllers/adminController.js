const Category = require('../src/models/Category');
const Brand = require('../src/models/Brand');
const Product = require('../src/models/Product');

const adminService = require('../services/adminService');
const invoiceService = require('../services/invoiceService');
const salesReportService = require('../services/salesReportService');
const dashboardService = require('../services/dashboardService');

const STATUS_CODES = require('../constants/statusCode');



exports.getSignin = (req, res) => {

    if (req.session.admin) return res.redirect('/admin/customers');

    const error = req.session.error || null;
    req.session.error = null;

    res.render('admin/signin', { error });
}

exports.postSignin = async (req, res) => {

    const result = await adminService.signin(req.body);

    if (!result.success) {
        req.session.error = result.message;
        return res.redirect('/admin/signin');
    }

    try {
        const user = result.user;

        req.session.admin = {
            id: user._id
        }

        res.redirect('/admin/customers');
    }
    catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        res.redirect('/admin/signin');
    }
}


exports.getCustomers = async (req, res) => {

    const search = req.query.search || "";
    const status = req.query.status || "all";
    const registered = req.query.registered || "all";

    const page = Number(req.query.page) || 1;

    const result = await adminService.getCustomers(page, search, status, registered);

    const customers = result.customers;
    const totalCustomers = result.totalCustomers;
    const stats = result.stats;
    const pagination = result.pagination;

    const error = req.session.error || null;
    req.session.error = null;

    res.render('admin/customers', { customers, totalCustomers, stats, pagination, search, status, registered, error });
}


exports.updateCustomerStatus = async (req, res) => {

    try {

        const result = await adminService.updateCustomerStatus(req.params.id, req.body.isBlocked);

        res.json(result);
    }
    catch (err) {

        console.log(err);

        res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: "Something went wrong. Please try again." });
    }
}



exports.getCategories = async (req, res) => {

    try {

        const page = parseInt(req.query.page) || 1;
        const limit = 5;

        const result = await adminService.getCategories(page, limit);

        const error = req.session.error || null;
        req.session.error = null;

        const message = req.session.message || null;
        req.session.message = null;

        const data = req.session.data || {};
        req.session.data = null;

        return res.render('admin/categories', { ...result, error, message, data });
    }
    catch (err) {
        console.log(err);

        res.send("Something went wrong");
    }
}

exports.postCategory = async (req, res) => {

    try {

        const result = await adminService.AddCategory(req.body, req.file);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            return res.redirect('/admin/categories');
        }

        req.session.message = result.message;
        return res.redirect('/admin/categories');
    }
    catch (err) {
        console.log(err);

        req.session.error = "Something went wrong. Please try again."
        return res.redirect('/admin/categories');
    }
}

exports.editCategory = async (req, res) => {

    try {

        const result = await adminService.editCategory(req.body, req.file);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            return res.redirect('/admin/categories');
        }

        req.session.message = result.message;
        return res.redirect('/admin/categories');
    }
    catch (err) {
        console.log(err);

        req.session.error = "Something went wrong. Please try again";
        return res.redirect('/admin/categories');
    }
}

exports.toggleCategoryStatus = async (req, res) => {

    try {
        const result = await adminService.toggleCategoryStatus(req.body);

        return res.json(result);
    }
    catch (err) {
        console.log(err);

        return res.json({
            success: false,
            message: "Something went wrong."
        });
    }
}



exports.getProducts = async (req, res) => {

    try {
        const page = parseInt(req.query.page) || 1;
        const limit = 5;

        const search = req.query.search || '';
        const categoryFilter = req.query.category || 'all';
        const statusFilter = req.query.status || 'all';

        const categories = await Category.find({ isActive: true });
        const brands = await Brand.find({ isActive: true });

        const result = await adminService.getProducts(
            page, limit, search, categoryFilter, statusFilter
        );

        const products = await Product.find({}, 'variants');
        let lowStockCount = 0;
        let outOfStockCount = 0;

        products.forEach((product) => {
            product.variants.forEach(variant => {
                if (variant.stock > 0 && variant.stock <= 10) {
                    lowStockCount++;
                }
                else if (variant.stock === 0) {
                    outOfStockCount++;
                }
            });
        });

        const error = req.session.error || null;
        req.session.error = null;

        const errors = req.session.errors || {};
        req.session.errors = {};

        const message = req.session.message || null;
        req.session.message = null;

        const formData = req.session.data || null;
        req.session.data = null;

        const formType = req.session.formType || null;
        req.session.formType = null;

        return res.render('admin/inventory', {
            ...result, categories, brands, search, categoryFilter, statusFilter, lowStockCount, outOfStockCount, error, errors, message, formData, formType
        });
    }
    catch (err) {
        console.log(err);

        return res.send("Error loading products.");
    }
}

exports.postProducts = async (req, res) => {

    try {
        const result = await adminService.addProducts(req.body, req.files);

        if (!result.success) {
            req.session.errors = result.errors;
            req.session.data = req.body;
            req.session.formType = "add";

            return res.redirect('/admin/products');
        }

        req.session.message = result.message;
        return res.redirect('/admin/products');
    }
    catch (err) {
        console.log(err);

        req.session.error = "Something went wrong. Please try again."
        return res.redirect('/admin/products');
    }
}


exports.toggleVariantStatus = async (req, res) => {

    try {
        const { productId, variantId } = req.body;

        const result = await adminService.toggleVariantStatus(productId, variantId);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.json({
            success: true,
            message: result.message,
            isActive: result.isActive
        });
    }
    catch (err) {
        console.log(err);

        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong."
        });
    }
}


exports.editProduct = async (req, res) => {

    try {
        const result = await adminService.editProduct(req.body, req.files);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            req.session.formType = "edit";

            return res.redirect('/admin/products');
        }

        req.session.message = result.message;
        return res.redirect('/admin/products');
    }
    catch (err) {
        console.log(err);

        req.session.error = "Something went wrong. Please try again."
        return res.redirect('/admin/products');
    }
}


exports.deleteProduct = async (req, res) => {

    try {
        const { id } = req.body;

        const result = await adminService.deleteProduct(id);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            })
        }

        return res.json({
            success: true,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);

        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong."
        });
    }
}



exports.getBrands = (req, res) => {

    res.render('admin/brands');
}



exports.getOrders = async (req, res) => {

    try {
        const search = req.query.search || '';
        const status = req.query.status || 'all';
        const dateRange = req.query.dateRange || 'all';
        const page = Number(req.query.page) || 1;

        const result = await adminService.getOrders(search, status, dateRange, page);

        const { orders, totalOrders, totalPages, currentPage } = result;

        const pagination = {
            totalPages,
            currentPage,
            total: totalOrders,
            limit: 10
        }

        const cardData = result.cardData;

        const error = req.session.error || null;
        req.session.error = null;

        return res.render('admin/order-management',
            { orders, totalOrders, pagination, search, status, dateRange, cardData, error });
    }
    catch (err) {
        console.log(err);

    }
}


exports.getOrderDetails = async (req, res) => {

    try {
        const { orderId } = req.params;

        const result = await adminService.getOrder(orderId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect('/admin/orders');
        }

        const { order, orderSummary } = result;

        return res.render('admin/order-details', { order, orderSummary });
    }
    catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again."
        return res.redirect('/admin/orders');
    }
}


exports.updateOrderStatus = async (req, res) => {

    try {
        const { orderId, status } = req.body;

        const result = await adminService.updateOrderStatus(orderId, status);

        if (!result.success) {
            return res.status(400).json(result);
        }

        return res.status(200).json(result);
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            success: false,
            message: "Something went wrong."
        });
    }
}


exports.getReturns = async (req, res) => {

    try {
        const { search, status, reason, dateRange, page } = req.query;

        const result = await adminService.getReturnOrders(search, status, reason, dateRange, page);

        const { returnItems, cardData, pagination } = result;

        const error = req.session.error || null;
        req.session.error = null;

        return res.render('admin/return-management',
            { returnItems, cardData, pagination, search, status, reason, dateRange, error }
        );
    }
    catch (err) {
        console.log(err);
        req.session.error = "Something went wrong."
        return res.redirect('/admin/orders');
    }
}


exports.getReturnItem = async (req, res) => {

    try {
        const { itemId } = req.params;

        const result = await adminService.getReturnItem(itemId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect('/admin/returns');
        }

        const order = result.order;
        const orderItem = result.orderItem;

        return res.render('admin/return-request', { order, orderItem });
    }
    catch (err) {
        console.log(err);
    }
}


exports.updateReturnStatus = async (req, res) => {

    try {
        const { itemId, status } = req.body;

        const result = await adminService.updateReturnStatus(itemId, status);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json(result);
        }

        return res.status(200).json(result);
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong."
        });
    }
}


exports.updateRefundStatus = async (req, res) => {

    try {
        const { itemId, newStatus } = req.body;

        const result = await adminService.updateRefundStatus(itemId, newStatus);

        return res.status(result.success ? 200 : 400).json(result);
    }
    catch (err) {
        console.log(err);

        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong."
        });
    }
}


exports.getOffers = async (req, res) => {

    try {
        const {
            search = "",
            type = "all",
            status = "all",
            page = 1
        } = req.query;

        const result = await adminService.getOffers({
            search,
            type,
            status,
            page
        });

        const { offers, categories, pagination, cardData } = result;

        return res.render('admin/offers', {
            offers,
            categories,
            pagination,
            cardData,
            search,
            type,
            status
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Unable to load offers.");
    }
}


exports.createOffer = async (req, res) => {

    try {
        const {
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
        } = req.body;

        const result = await adminService.createOffer({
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

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.CREATED).json({
            success: true,
            message: "Offer created successfully."
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to create offer."
        });
    }
}


exports.editOffer = async (req, res) => {

    try {
        const { offerId } = req.params;

        const {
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
        } = req.body;

        const result = await adminService.editOffer({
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
        },
            offerId
        );

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: "Offer updated successfully."
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to update offer."
        });
    }
}


exports.toggleOfferStatus = async (req, res) => {

    try {
        const { offerId, isActive } = req.body;

        const result = await adminService.toggleOfferStatus(offerId, isActive);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: "Updated offer status successfully."
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to update offer status."
        });
    }
}


exports.deleteOffer = async (req, res) => {

    try {
        const { offerId } = req.params;

        const result = await adminService.deleteOffer(offerId);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: "Offer deleted successfully."
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to delete offer."
        });
    }
}


exports.searchOfferProducts = async (req, res) => {

    try {
        const { q = "", page = 1 } = req.query;

        const result = await adminService.searchOfferProducts(q, page);

        const { products, pagination } = result;

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            products,
            pagination
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to retrieve products."
        });
    }
}


exports.getCoupons = async (req, res) => {

    try {
        const { search = "", status = "all", type = "all", page = 1 } = req.query;

        const result = await adminService.getCoupons(search, status, type, page);

        const error = req.session.error || null;
        req.session.error = null;

        return res.render('admin/coupons', { ...result, search, status, type, error });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Something went wrong. Please try again.");
    }
}


exports.createCoupon = async (req, res) => {

    try {
        const result = await adminService.createCoupon(req.body);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.CREATED).json({
            success: true,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to create the coupon. Please try again."
        });
    }
}


exports.editCoupon = async (req, res) => {

    try {
        const { couponId } = req.params;

        const result = await adminService.editCoupon(couponId, req.body);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to edit the coupon. Please try again."
        });
    }
}


exports.toggleCouponStatus = async (req, res) => {

    try {
        const { couponId, isActive } = req.body;

        const result = await adminService.toggleCouponStatus(couponId, isActive);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to update the coupon status. Please try again."
        });
    }
}


exports.deleteCoupon = async (req, res) => {

    try {
        const { couponId } = req.params;

        const result = await adminService.deleteCoupon(couponId);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to delete the coupon. Please try again."
        });
    }
}


exports.downloadInvoice = async (req, res) => {

    try {
        const { orderId } = req.params;

        const result = await invoiceService.generateInvoicePdf(orderId);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        const { pdf, invoiceNumber } = result;

        const pdfBuffer = Buffer.from(pdf);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${invoiceNumber}.pdf"`);
        res.setHeader('Cache-Control', 'no-store');

        return res.status(STATUS_CODES.OK).send(pdfBuffer);
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to download invoice. Please try again."
        });
    }
}


exports.getSalesReport = async (req, res) => {

    try {
        const { period = "monthly", fromDate, toDate, page = 1 } = req.query;

        const result = await salesReportService.getSalesReport(period, fromDate, toDate, page);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect('/admin/sales-report');
        }

        const { summary, orders, revenueTrends, currentPage, totalPages, startDate, endDate } = result;

        const lastPage = Math.max(totalPages, 1);

        if (currentPage > lastPage) {
            const params = new URLSearchParams();

            params.set("period", period);
            params.set("page", lastPage);

            if (period === "custom") {
                params.set("fromDate", fromDate);
                params.set("toDate", toDate);
            }

            return res.redirect(`/admin/sales-report?${params.toString()}`);
        }

        const error = req.session.error || null;
        req.session.error = null;

        res.render('admin/sales-performance', { summary, orders, revenueTrends, currentPage, totalPages, startDate, endDate, period, fromDate, toDate, error });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Unable to load the sales report. Please try again.");
    }
}


exports.downloadSalesReportPDF = async (req, res) => {

    try {
        const { period = "monthly", fromDate, toDate } = req.query;

        const result = await salesReportService.generateSalesReportPDF(period, fromDate, toDate);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect('/admin/sales-report');
        }

        const { pdf } = result;

        const pdfBuffer = Buffer.from(pdf);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="VOLTIQ-Sales-Report.pdf"');
        res.setHeader('Cache-Control', 'no-store');

        return res.status(STATUS_CODES.OK).send(pdfBuffer);
    }
    catch (err) {
        console.log(err);
        req.session.error = "Unable to download the sales report in pdf format."
        return res.redirect('/admin/sales-report');
    }
}


exports.downloadSalesReportExcel = async (req, res) => {

    try {
        const { period = "monthly", fromDate, toDate } = req.query;

        const result = await salesReportService.generateSalesReportExcel(period, fromDate, toDate);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect('/admin/sales-report');
        }

        const { buffer } = result;

        const excelBuffer = Buffer.from(buffer);

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="VOLTIQ-Sales-Report.xlsx"');
        res.setHeader('Cache-Control', 'no-store');

        return res.status(STATUS_CODES.OK).send(excelBuffer);
    }
    catch (err) {
        console.log(err);
        req.session.error = "Unable to download the sales report in excel format.";
        return res.redirect('/admin/sales-report');
    }
}


exports.getDashboard = async (req, res) => {

    try {
        const { period = "monthly" } = req.query;

        const result = await dashboardService.getDashboard(period);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect('/admin/dashboard');
        }

        const { summary, revenueTrends, topProducts, topCategories, topBrands, recentOrders } = result;

        const error = req.session.error || null;
        req.session.error = null;

        return res.render('admin/dashboard', {
            filters: { period },
            dashboardData: {
                summary, revenueTrends, topProducts, topCategories, topBrands
            },
            recentOrders,
            error
        });
    }
    catch (err) {
        console.log(err);
        req.session.error = "Something went wrong.";
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Unable to load the dashboard. Please try again.");
    }
}





exports.logout = (req, res) => {

    delete req.session.admin;

    req.session.save((err) => {
        if (err) {
            console.log(err);
            return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).send("Logout failed.");
        }

        return res.redirect('/admin/signin');
    });
}


exports.getBrands = async (req, res) => {

    try {
        const { search = "", status = "all", page = 1 } = req.query;

        const result = await adminService.getBrands(search, status, page);

        const { brands, cardData, pagination } = result;

        return res.render('admin/brands', { search, status, brands, cardData, pagination });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Something went wrong. Please try again.");
    }
}


exports.createBrand = async (req, res) => {

    try {
        const result = await adminService.createBrand(req.body, req.file);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.CREATED).json({
            success: true,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to create the brand. Please try again."
        });
    }
}


exports.editBrand = async (req, res) => {

    try {
        const { brandId } = req.params;

        const result = await adminService.editBrand(brandId, req.body, req.file);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to edit the brand. Please try again."
        });
    }
}


exports.toggleBrandStatus = async (req, res) => {

    try {
        const { brandId, isActive } = req.body;

        const result = await adminService.toggleBrandStatus(brandId, isActive);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to update the brand status. Please try again."
        });
    }
}


exports.deleteBrand = async (req, res) => {

    try {
        const { brandId } = req.params;

        const result = await adminService.deleteBrand(brandId);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.status(STATUS_CODES.OK).json({
            success: false,
            message: result.message
        });
    }
    catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: true,
            message: "Unable to delete the brand. Please try again."
        });
    }
}