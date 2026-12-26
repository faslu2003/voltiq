import Category from "../src/models/Category.js";
import Brand from "../src/models/Brand.js";
import Product from "../src/models/Product.js";

import * as adminService from "../services/adminService.js";
import * as invoiceService from "../services/invoiceService.js";
import * as salesReportService from "../services/salesReportService.js";
import * as dashboardService from "../services/dashboardService.js";

import STATUS_CODES from "../constants/statusCode.js";

export const getSignin = (req, res) => {
    if (req.session.admin) return res.redirect("/admin/customers");

    const error = req.session.error || null;
    req.session.error = null;

    res.render("admin/signin", { error });
};

export const postSignin = async (req, res) => {
    const result = await adminService.signin(req.body);

    if (!result.success) {
        req.session.error = result.message;
        return res.redirect("/admin/signin");
    }

    try {
        const user = result.user;

        req.session.admin = {
            id: user._id
        };

        res.redirect("/admin/customers");
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again";

        res.redirect("/admin/signin");
    }
};

export const getCustomers = async (req, res) => {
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

    res.render("admin/customers", {
        customers,
        totalCustomers,
        stats,
        pagination,
        search,
        status,
        registered,
        error
    });
};

export const updateCustomerStatus = async (req, res) => {
    try {
        const result = await adminService.updateCustomerStatus(req.params.id, req.body.isBlocked);

        res.json(result);
    } catch (err) {
        console.log(err);

        res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
};

export const getCategories = async (req, res) => {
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

        return res.render("admin/categories", { ...result, error, message, data });
    } catch (err) {
        console.log(err);

        res.send("Something went wrong");
    }
};

export const postCategory = async (req, res) => {
    try {
        const result = await adminService.AddCategory(req.body, req.file);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            return res.redirect("/admin/categories");
        }

        req.session.message = result.message;
        return res.redirect("/admin/categories");
    } catch (err) {
        console.log(err);

        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/admin/categories");
    }
};

export const editCategory = async (req, res) => {
    try {
        const result = await adminService.editCategory(req.body, req.file);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            return res.redirect("/admin/categories");
        }

        req.session.message = result.message;
        return res.redirect("/admin/categories");
    } catch (err) {
        console.log(err);

        req.session.error = "Something went wrong. Please try again";
        return res.redirect("/admin/categories");
    }
};

export const toggleCategoryStatus = async (req, res) => {
    try {
        const result = await adminService.toggleCategoryStatus(req.body);

        return res.json(result);
    } catch (err) {
        console.log(err);

        return res.json({
            success: false,
            message: "Something went wrong."
        });
    }
};

export const getProducts = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = 5;

        const search = req.query.search || "";
        const categoryFilter = req.query.category || "all";
        const statusFilter = req.query.status || "all";

        const categories = await Category.find({ isActive: true });
        const brands = await Brand.find({ isActive: true });

        const result = await adminService.getProducts(
            page,
            limit,
            search,
            categoryFilter,
            statusFilter
        );

        const products = await Product.find({}, "variants");
        let lowStockCount = 0;
        let outOfStockCount = 0;

        products.forEach((product) => {
            product.variants.forEach((variant) => {
                if (variant.stock > 0 && variant.stock <= 10) {
                    lowStockCount++;
                } else if (variant.stock === 0) {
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

        return res.render("admin/inventory", {
            ...result,
            categories,
            brands,
            search,
            categoryFilter,
            statusFilter,
            lowStockCount,
            outOfStockCount,
            error,
            errors,
            message,
            formData,
            formType
        });
    } catch (err) {
        console.log(err);

        return res.send("Error loading products.");
    }
};

export const postProducts = async (req, res) => {
    try {
        const result = await adminService.addProducts(req.body, req.files);

        if (!result.success) {
            req.session.errors = result.errors;
            req.session.data = req.body;
            req.session.formType = "add";

            return res.redirect("/admin/products");
        }

        req.session.message = result.message;
        return res.redirect("/admin/products");
    } catch (err) {
        console.log(err);

        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/admin/products");
    }
};

export const toggleVariantStatus = async (req, res) => {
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
    } catch (err) {
        console.log(err);

        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong."
        });
    }
};

export const editProduct = async (req, res) => {
    try {
        const result = await adminService.editProduct(req.body, req.files);

        if (!result.success) {
            req.session.error = result.message;
            req.session.data = req.body;
            req.session.formType = "edit";

            return res.redirect("/admin/products");
        }

        req.session.message = result.message;
        return res.redirect("/admin/products");
    } catch (err) {
        console.log(err);

        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/admin/products");
    }
};

export const deleteProduct = async (req, res) => {
    try {
        const { id } = req.body;

        const result = await adminService.deleteProduct(id);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: result.message
            });
        }

        return res.json({
            success: true,
            message: result.message
        });
    } catch (err) {
        console.log(err);

        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong."
        });
    }
};

// Legacy stub previously shadowed by the active getBrands export below.
// const getBrandsLegacyStub = (req, res) => {
//     res.render('admin/brands');
// };

export const getOrders = async (req, res) => {
    try {
        const search = req.query.search || "";
        const status = req.query.status || "all";
        const dateRange = req.query.dateRange || "all";
        const page = Number(req.query.page) || 1;

        const result = await adminService.getOrders(search, status, dateRange, page);

        const { orders, totalOrders, totalPages, currentPage } = result;

        const pagination = {
            totalPages,
            currentPage,
            total: totalOrders,
            limit: 10
        };

        const cardData = result.cardData;

        const error = req.session.error || null;
        req.session.error = null;

        return res.render("admin/order-management", {
            orders,
            totalOrders,
            pagination,
            search,
            status,
            dateRange,
            cardData,
            error
        });
    } catch (err) {
        console.log(err);
    }
};

export const getOrderDetails = async (req, res) => {
    try {
        const { orderId } = req.params;

        const result = await adminService.getOrder(orderId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/admin/orders");
        }

        const { order, orderSummary } = result;

        return res.render("admin/order-details", { order, orderSummary });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong. Please try again.";
        return res.redirect("/admin/orders");
    }
};

export const updateOrderStatus = async (req, res) => {
    try {
        const { orderId, status } = req.body;

        const result = await adminService.updateOrderStatus(orderId, status);

        if (!result.success) {
            return res.status(400).json(result);
        }

        return res.status(200).json(result);
    } catch (err) {
        console.log(err);
        return res.status(500).json({
            success: false,
            message: "Something went wrong."
        });
    }
};

export const getReturns = async (req, res) => {
    try {
        const { search, status, reason, dateRange, page } = req.query;

        const result = await adminService.getReturnOrders(search, status, reason, dateRange, page);

        const { returnItems, cardData, pagination } = result;

        const error = req.session.error || null;
        req.session.error = null;

        return res.render("admin/return-management", {
            returnItems,
            cardData,
            pagination,
            search,
            status,
            reason,
            dateRange,
            error
        });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong.";
        return res.redirect("/admin/orders");
    }
};

export const getReturnItem = async (req, res) => {
    try {
        const { itemId } = req.params;

        const result = await adminService.getReturnItem(itemId);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/admin/returns");
        }

        const order = result.order;
        const orderItem = result.orderItem;

        return res.render("admin/return-request", { order, orderItem });
    } catch (err) {
        console.log(err);
    }
};

export const updateReturnStatus = async (req, res) => {
    try {
        const { itemId, status } = req.body;

        const result = await adminService.updateReturnStatus(itemId, status);

        if (!result.success) {
            return res.status(STATUS_CODES.BAD_REQUEST).json(result);
        }

        return res.status(200).json(result);
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong."
        });
    }
};

export const updateRefundStatus = async (req, res) => {
    try {
        const { itemId, newStatus } = req.body;

        const result = await adminService.updateRefundStatus(itemId, newStatus);

        return res.status(result.success ? 200 : 400).json(result);
    } catch (err) {
        console.log(err);

        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Something went wrong."
        });
    }
};

export const getOffers = async (req, res) => {
    try {
        const { search = "", type = "all", status = "all", page = 1 } = req.query;

        const result = await adminService.getOffers({
            search,
            type,
            status,
            page
        });

        const { offers, categories, pagination, cardData } = result;

        return res.render("admin/offers", {
            offers,
            categories,
            pagination,
            cardData,
            search,
            type,
            status
        });
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).send("Unable to load offers.");
    }
};

export const createOffer = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to create offer."
        });
    }
};

export const editOffer = async (req, res) => {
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

        const result = await adminService.editOffer(
            {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to update offer."
        });
    }
};

export const toggleOfferStatus = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to update offer status."
        });
    }
};

export const deleteOffer = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to delete offer."
        });
    }
};

export const searchOfferProducts = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to retrieve products."
        });
    }
};

export const getCoupons = async (req, res) => {
    try {
        const { search = "", status = "all", type = "all", page = 1 } = req.query;

        const result = await adminService.getCoupons(search, status, type, page);

        const error = req.session.error || null;
        req.session.error = null;

        return res.render("admin/coupons", { ...result, search, status, type, error });
    } catch (err) {
        console.log(err);
        return res
            .status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Something went wrong. Please try again.");
    }
};

export const createCoupon = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to create the coupon. Please try again."
        });
    }
};

export const editCoupon = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to edit the coupon. Please try again."
        });
    }
};

export const toggleCouponStatus = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to update the coupon status. Please try again."
        });
    }
};

export const deleteCoupon = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to delete the coupon. Please try again."
        });
    }
};

export const downloadInvoice = async (req, res) => {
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

export const getSalesReport = async (req, res) => {
    try {
        const { period = "monthly", fromDate, toDate, page = 1 } = req.query;

        const result = await salesReportService.getSalesReport(period, fromDate, toDate, page);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/admin/sales-report");
        }

        const { summary, orders, revenueTrends, currentPage, totalPages, startDate, endDate } =
            result;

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

        res.render("admin/sales-performance", {
            summary,
            orders,
            revenueTrends,
            currentPage,
            totalPages,
            startDate,
            endDate,
            period,
            fromDate,
            toDate,
            error
        });
    } catch (err) {
        console.log(err);
        return res
            .status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Unable to load the sales report. Please try again.");
    }
};

export const downloadSalesReportPDF = async (req, res) => {
    try {
        const { period = "monthly", fromDate, toDate } = req.query;

        const result = await salesReportService.generateSalesReportPDF(period, fromDate, toDate);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/admin/sales-report");
        }

        const { pdf } = result;

        const pdfBuffer = Buffer.from(pdf);

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", 'attachment; filename="VOLTIQ-Sales-Report.pdf"');
        res.setHeader("Cache-Control", "no-store");

        return res.status(STATUS_CODES.OK).send(pdfBuffer);
    } catch (err) {
        console.log(err);
        req.session.error = "Unable to download the sales report in pdf format.";
        return res.redirect("/admin/sales-report");
    }
};

export const downloadSalesReportExcel = async (req, res) => {
    try {
        const { period = "monthly", fromDate, toDate } = req.query;

        const result = await salesReportService.generateSalesReportExcel(period, fromDate, toDate);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/admin/sales-report");
        }

        const { buffer } = result;

        const excelBuffer = Buffer.from(buffer);

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader("Content-Disposition", 'attachment; filename="VOLTIQ-Sales-Report.xlsx"');
        res.setHeader("Cache-Control", "no-store");

        return res.status(STATUS_CODES.OK).send(excelBuffer);
    } catch (err) {
        console.log(err);
        req.session.error = "Unable to download the sales report in excel format.";
        return res.redirect("/admin/sales-report");
    }
};

export const getDashboard = async (req, res) => {
    try {
        const { period = "monthly" } = req.query;

        const result = await dashboardService.getDashboard(period);

        if (!result.success) {
            req.session.error = result.message;
            return res.redirect("/admin/dashboard");
        }

        const { summary, revenueTrends, topProducts, topCategories, topBrands, recentOrders } =
            result;

        const error = req.session.error || null;
        req.session.error = null;

        return res.render("admin/dashboard", {
            filters: { period },
            dashboardData: {
                summary,
                revenueTrends,
                topProducts,
                topCategories,
                topBrands
            },
            recentOrders,
            error
        });
    } catch (err) {
        console.log(err);
        req.session.error = "Something went wrong.";
        return res
            .status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Unable to load the dashboard. Please try again.");
    }
};

export const logout = (req, res) => {
    delete req.session.admin;

    req.session.save((err) => {
        if (err) {
            console.log(err);
            return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).send("Logout failed.");
        }

        return res.redirect("/admin/signin");
    });
};

export const getBrands = async (req, res) => {
    try {
        const { search = "", status = "all", page = 1 } = req.query;

        const result = await adminService.getBrands(search, status, page);

        const { brands, cardData, pagination } = result;

        return res.render("admin/brands", { search, status, brands, cardData, pagination });
    } catch (err) {
        console.log(err);
        return res
            .status(STATUS_CODES.INTERNAL_SERVER_ERROR)
            .send("Something went wrong. Please try again.");
    }
};

export const createBrand = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to create the brand. Please try again."
        });
    }
};

export const editBrand = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to edit the brand. Please try again."
        });
    }
};

export const toggleBrandStatus = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Unable to update the brand status. Please try again."
        });
    }
};

export const deleteBrand = async (req, res) => {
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
    } catch (err) {
        console.log(err);
        return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({
            success: true,
            message: "Unable to delete the brand. Please try again."
        });
    }
};
