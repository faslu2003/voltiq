import * as salesReportService from './salesReportService.js';

import Order from '../src/models/Order.js';


export const getDashboard = async (period = "monthly") => {

    const result = await salesReportService.getSalesReport(period);

    if (!result.success) {
        return result;
    }

    const { summary, revenueTrends, startDate, endDate } = result;

    const rankings = await Order.aggregate([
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
            $unwind: "$eligibleItems"
        },
        {
            $lookup: {
                from: "products",
                localField: "eligibleItems.productId",
                foreignField: "_id",
                as: "product"
            }
        },
        {
            $unwind: {
                path: "$product",
                preserveNullAndEmptyArrays: true
            }
        },
        {
            $lookup: {
                from: "categories",
                localField: "product.categoryId",
                foreignField: "_id",
                as: "category"
            }
        },
        {
            $unwind: {
                path: "$category",
                preserveNullAndEmptyArrays: true
            }
        },
        {
            $lookup: {
                from: "brands",
                localField: "product.brandId",
                foreignField: "_id",
                as: "brand"
            }
        },
        {
            $unwind: {
                path: "$brand",
                preserveNullAndEmptyArrays: true
            }
        },
        {
            $facet: {
                topProducts: getRankingStages(
                    "$eligibleItems.productId",
                    "$eligibleItems.productName"
                ),
                topCategories: getRankingStages(
                    "$category._id", 
                    "$category.categoryName"
                ),
                topBrands: getRankingStages(
                    "$brand._id", 
                    "$brand.name"
                )
            }
        }
    ]);

    const { topProducts, topCategories, topBrands } = rankings[0];

    const recentOrders = await Order.find()
    .sort({ createdAt: -1, _id: -1 })
    .limit(5)
    .select({ _id: 0, orderId: 1, "shippingAddress.fullName": 1, totalPrice: 1, orderStatus: 1, createdAt: 1, "payment.paymentMethod": 1 })
    .lean();

    return {
        success: true,
        summary,
        revenueTrends,
        topProducts,
        topCategories,
        topBrands,
        recentOrders
    };
}


const getRankingStages = (groupBy, nameField) => {
    return [
        {
            $group: {
                _id: groupBy,
                name: { $first: nameField },
                unitsSold: { $sum: "$eligibleItems.quantity" }
            }
        },
        {
            $match: {
                _id: { $ne: null }
            }
        },
        {
            $sort: { unitsSold: -1, _id: 1 }
        },
        {
            $limit: 10
        },
        {
            $project: {
                _id: 0,
                name: 1,
                unitsSold: 1
            }
        }
    ]
};