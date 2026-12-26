import Order from "../src/models/Order.js";

import ejs from "ejs";
import path from "node:path";

import * as dateRange from "../utils/dateRange.js";
import * as revenueUtils from "../utils/revenueUtils.js";
import * as pdfGenerator from "../utils/pdfGenerator.js";

import ExcelJS from "exceljs";

export const getSalesReport = async (period, fromDate, toDate, page = 1, paginate = true) => {
    const result = dateRange.getDateRange(period, fromDate, toDate);

    if (!result.success) {
        return result;
    }

    const { startDate, endDate } = result;

    let groupingUnit = "day";

    if (period === "daily") {
        groupingUnit = "hour";
    }

    if (period === "yearly") {
        groupingUnit = "month";
    }

    page = Number(page);

    if (!Number.isSafeInteger(page) || page < 1) {
        page = 1;
    }

    const limit = 10;
    const skip = (page - 1) * limit;

    const paginationStages = paginate ? [{ $skip: skip }, { $limit: limit }] : [];

    const reportData = await Order.aggregate([
        {
            $match: {
                orderStatus: "Delivered",
                "payment.paymentStatus": "Paid",
                deliveredAt: { $gte: startDate, $lt: endDate }
            }
        },
        {
            $addFields: {
                eligibleItems: {
                    $filter: {
                        input: "$orderItems",
                        as: "item",
                        cond: {
                            $and: [
                                { $ne: ["$$item.cancellationDetails.cancelStatus", "Cancelled"] },
                                { $ne: ["$$item.returnDetails.returnStatus", "Completed"] }
                            ]
                        }
                    }
                }
            }
        },
        {
            $match: {
                "eligibleItems.0": { $exists: true }
            }
        },
        {
            $addFields: {
                itemsSold: {
                    $sum: "$eligibleItems.quantity"
                },
                orderAmount: {
                    $sum: {
                        $map: {
                            input: "$eligibleItems",
                            as: "item",
                            in: {
                                $multiply: [
                                    {
                                        $ifNull: ["$$item.originalPrice", "$$item.orderedPrice"]
                                    },
                                    "$$item.quantity"
                                ]
                            }
                        }
                    }
                },
                offerDiscount: {
                    $sum: {
                        $map: {
                            input: "$eligibleItems",
                            as: "item",
                            in: {
                                $multiply: [
                                    {
                                        $ifNull: ["$$item.offerDiscount", 0]
                                    },
                                    "$$item.quantity"
                                ]
                            }
                        }
                    }
                },
                couponDiscount: {
                    $sum: "$eligibleItems.discountAllocated"
                }
            }
        },
        {
            $addFields: {
                totalDiscount: {
                    $add: ["$offerDiscount", "$couponDiscount"]
                },
                netSales: {
                    $subtract: ["$orderAmount", { $add: ["$offerDiscount", "$couponDiscount"] }]
                }
            }
        },
        {
            $facet: {
                summary: [
                    {
                        $group: {
                            _id: null,
                            totalOrders: { $sum: 1 },
                            totalItemsSold: { $sum: "$itemsSold" },
                            totalOrderAmount: { $sum: "$orderAmount" },
                            totalOfferDiscount: { $sum: "$offerDiscount" },
                            totalCouponDiscount: { $sum: "$couponDiscount" },
                            overallDiscount: { $sum: "$totalDiscount" },
                            totalNetSales: { $sum: "$netSales" }
                        }
                    },
                    {
                        $project: {
                            _id: 0,
                            totalOrders: 1,
                            totalItemsSold: 1,
                            totalOrderAmount: { $round: ["$totalOrderAmount", 2] },
                            totalOfferDiscount: { $round: ["$totalOfferDiscount", 2] },
                            totalCouponDiscount: { $round: ["$totalCouponDiscount", 2] },
                            overallDiscount: { $round: ["$overallDiscount", 2] },
                            totalNetSales: { $round: ["$totalNetSales", 2] }
                        }
                    }
                ],
                orders: [
                    {
                        $sort: { deliveredAt: -1, _id: -1 }
                    },
                    ...paginationStages,
                    {
                        $project: {
                            _id: 0,
                            date: "$deliveredAt",
                            orderId: 1,
                            customerName: "$shippingAddress.fullName",
                            itemsSold: 1,
                            orderAmount: { $round: ["$orderAmount", 2] },
                            offerDiscount: { $round: ["$offerDiscount", 2] },
                            couponDiscount: { $round: ["$couponDiscount", 2] },
                            totalDiscount: { $round: ["$totalDiscount", 2] },
                            netSales: { $round: ["$netSales", 2] },
                            paymentMethod: "$payment.paymentMethod"
                        }
                    }
                ],
                revenueTrends: [
                    {
                        $group: {
                            _id: {
                                $dateTrunc: {
                                    date: "$deliveredAt",
                                    unit: groupingUnit,
                                    timezone: "Asia/Kolkata"
                                }
                            },
                            netSales: {
                                $sum: "$netSales"
                            }
                        }
                    },
                    {
                        $sort: { _id: 1 }
                    },
                    {
                        $project: {
                            _id: 0,
                            date: "$_id",
                            netSales: { $round: ["$netSales", 2] }
                        }
                    }
                ]
            }
        }
    ]);

    let { summary, revenueTrends } = reportData[0];
    const { orders } = reportData[0];

    revenueTrends = revenueUtils.fillMissingIntervals(
        revenueTrends,
        startDate,
        endDate,
        groupingUnit
    );

    if (summary.length === 0) {
        summary = {
            totalOrders: 0,
            totalItemsSold: 0,
            totalOrderAmount: 0,
            totalOfferDiscount: 0,
            totalCouponDiscount: 0,
            overallDiscount: 0,
            totalNetSales: 0
        };
    } else {
        summary = summary[0];
    }

    const totalPages = Math.ceil(summary.totalOrders / limit);

    return {
        success: true,
        summary,
        orders,
        revenueTrends,
        currentPage: page,
        totalPages,
        startDate,
        endDate
    };
};

export const generateSalesReportPDF = async (period, fromDate, toDate) => {
    const result = await getSalesReport(period, fromDate, toDate, 1, false);

    if (!result.success) {
        return result;
    }

    const { startDate, endDate, summary, orders } = result;

    const templatePath = path.join(import.meta.dirname, "../views/shared/sales-report.ejs");

    const html = await ejs.renderFile(templatePath, {
        period,
        startDate,
        endDate,
        generatedAt: new Date(),
        summary,
        orders
    });

    const pdf = await pdfGenerator.generatePDF(html, true);

    return {
        success: true,
        pdf
    };
};

export const generateSalesReportExcel = async (period, fromDate, toDate) => {
    const result = await getSalesReport(period, fromDate, toDate, 1, false);

    if (!result.success) {
        return result;
    }

    const { startDate, endDate, summary, orders } = result;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "voltiq";

    const summarySheet = workbook.addWorksheet("Sales Summary");
    const ordersSheet = workbook.addWorksheet("Order Breakdown");

    const displayEndDate = new Date(endDate.getTime() - 1);

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "Asia/Kolkata"
        });
    };

    summarySheet.addRow(["VOLTIQ -- Sales Report"]);

    summarySheet.addRows([
        ["Period", period],
        ["From Date", formatDate(startDate)],
        ["To Date", formatDate(displayEndDate)],
        [
            "Generated At",
            new Date().toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
                hour12: true
            }) + " IST"
        ]
    ]);

    summarySheet.addRow([]);

    const {
        totalOrders,
        totalItemsSold,
        totalOrderAmount,
        totalOfferDiscount,
        totalCouponDiscount,
        overallDiscount,
        totalNetSales
    } = summary;

    summarySheet.addRow(["Metric", "Value"]);

    summarySheet.addRows([
        ["Total Orders", totalOrders],
        ["Total Items Sold", totalItemsSold],
        ["Overall Order Amount", totalOrderAmount],
        ["Offer Discounts", totalOfferDiscount],
        ["Coupon Deductions", totalCouponDiscount],
        ["Overall Discount", overallDiscount],
        ["Net Sales", totalNetSales]
    ]);

    const summaryHeader = summarySheet.getRow(7);

    summaryHeader.font = {
        bold: true,
        color: { argb: "FFFFFFFF" }
    };

    summaryHeader.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF6941C6" }
    };

    summaryHeader.height = 25;

    summarySheet.getColumn("A").width = 30;
    summarySheet.getColumn("B").width = 25;

    summarySheet.mergeCells("A1:B1");
    summarySheet.getCell("A1").font = {
        size: 18,
        bold: true,
        color: { argb: "FF6941C6" }
    };

    summarySheet.getRow(1).height = 35;

    summarySheet.getRow(14).font = {
        bold: true,
        color: { argb: "FF6941C6" }
    };

    const currencyFormat = '"₹"#,##0.00';

    for (let i = 10; i <= 14; i++) {
        summarySheet.getCell(`B${i}`).numFmt = currencyFormat;
    }

    ordersSheet.columns = [
        { header: "Date", key: "date", width: 18 },
        { header: "Order ID", key: "orderId", width: 25 },
        { header: "Customer", key: "customerName", width: 25 },
        { header: "Items Sold", key: "itemsSold", width: 18 },
        { header: "Order Amount", key: "orderAmount", width: 18 },
        { header: "Offer Discount", key: "offerDiscount", width: 18 },
        { header: "Coupon Discount", key: "couponDiscount", width: 18 },
        { header: "Total Discount", key: "totalDiscount", width: 20 },
        { header: "Net Sale", key: "netSales", width: 20 },
        { header: "Payment Method", key: "paymentMethod", width: 18 }
    ];

    const formattedOrders = orders.map((order) => {
        return {
            ...order,
            date: formatDate(order.date)
        };
    });

    ordersSheet.addRows(formattedOrders);

    const ordersHeader = ordersSheet.getRow(1);

    ordersHeader.font = {
        bold: true,
        color: { argb: "FFFFFFFF" }
    };

    ordersHeader.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF6941C6" }
    };

    ordersHeader.height = 25;

    ordersSheet.getColumn("orderAmount").numFmt = currencyFormat;
    ordersSheet.getColumn("offerDiscount").numFmt = currencyFormat;
    ordersSheet.getColumn("couponDiscount").numFmt = currencyFormat;
    ordersSheet.getColumn("totalDiscount").numFmt = currencyFormat;
    ordersSheet.getColumn("netSales").numFmt = currencyFormat;

    ordersSheet.views = [{ state: "frozen", ySplit: 1 }];

    const buffer = await workbook.xlsx.writeBuffer();

    return {
        success: true,
        buffer
    };
};
