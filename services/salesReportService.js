const dateRange = require('../utils/dateRange');
const Order = require('../src/models/Order');

const revenueUtils = require('../utils/revenueUtils');

const ejs = require('ejs');
const path = require('path');
const pdfGenerator = require('../utils/pdfGenerator');


exports.getSalesReport = async (period, fromDate, toDate, page = 1, paginate = true) => {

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

    const paginationStages = paginate
        ? [
            { $skip: skip },
            { $limit: limit }
        ]
        : [];

    const reportData = await Order.aggregate([
        {
            $match: {
                orderStatus: "Delivered",
                "payment.paymentStatus": "Paid",
                "deliveredAt": { $gte: startDate, $lt: endDate }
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
                                $multiply: [{
                                    $ifNull: ["$$item.originalPrice", "$$item.orderedPrice"]
                                }, "$$item.quantity"]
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
                                $multiply: [{
                                    $ifNull: ["$$item.offerDiscount", 0]
                                }, "$$item.quantity"]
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

    let { summary, orders, revenueTrends } = reportData[0];

    revenueTrends = revenueUtils.fillMissingIntervals(revenueTrends, startDate, endDate, groupingUnit);

    if (summary.length === 0) {
        summary = {
            totalOrders: 0,
            totalItemsSold: 0,
            totalOrderAmount: 0,
            totalOfferDiscount: 0,
            totalCouponDiscount: 0,
            overallDiscount: 0,
            totalNetSales: 0
        }
    }
    else {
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
}


exports.generateSalesReportPDF = async (period, fromDate, toDate) => {

    const result = await exports.getSalesReport(period, fromDate, toDate, 1, false);

    if (!result.success) {
        return result;
    }

    const { startDate, endDate, summary, orders } = result;

    const templatePath = path.join(__dirname, '../views/shared/sales-report.ejs');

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
}