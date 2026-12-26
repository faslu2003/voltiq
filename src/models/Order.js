import mongoose from "mongoose";

const returnSchema = new mongoose.Schema({
    returnStatus: {
        type: String,
        enum: [
            "Not Requested",
            "Requested",
            "Approved",
            "Rejected",
            "Picked Up",
            "Received",
            "Completed"
        ],
        default: "Not Requested"
    },
    reason: {
        type: String
    },
    additionalDetails: {
        type: String
    },
    requestedAt: {
        type: Date
    },
    refundAmount: {
        type: Number,
        min: 0
    },
    refundStatus: {
        type: String,
        enum: ["Pending", "Completed"]
    }
});

const cancelSchema = new mongoose.Schema({
    cancelStatus: {
        type: String,
        enum: ["Not Requested", "Cancelled"],
        default: "Not Requested"
    },
    reason: {
        type: String
    },
    requestedAt: {
        type: Date
    },
    refundAmount: {
        type: Number,
        min: 0
    },
    refundStatus: {
        type: String,
        enum: ["Not Applicable", "Pending", "Completed"]
    }
});

const orderItemsSchema = new mongoose.Schema({
    productId: {
        type: mongoose.SchemaTypes.ObjectId,
        ref: "Product",
        required: true
    },
    variantId: {
        type: mongoose.SchemaTypes.ObjectId,
        required: true
    },
    productName: {
        type: String,
        required: true,
        trim: true
    },
    color: {
        type: String,
        required: true
    },
    storage: {
        type: String
    },
    quantity: {
        type: Number,
        min: 1,
        required: true
    },
    imgUrl: {
        type: String,
        required: true
    },
    originalPrice: {
        type: Number,
        min: 0
    },
    offerDiscount: {
        type: Number,
        min: 0,
        default: 0
    },
    orderedPrice: {
        type: Number,
        min: 0,
        required: true
    },
    discountAllocated: {
        type: Number,
        min: 0,
        default: 0
    },
    returnDetails: {
        type: returnSchema,
        default: () => ({})
    },
    cancellationDetails: {
        type: cancelSchema,
        default: () => ({})
    }
});

const shippingAddressSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true
    },
    phoneNumber: {
        type: Number,
        required: true
    },
    houseName: {
        type: String,
        required: true
    },
    locality: {
        type: String,
        required: true
    },
    pincode: {
        type: Number,
        required: true
    },
    landmark: {
        type: String
    },
    city: {
        type: String,
        required: true
    },
    state: {
        type: String,
        required: true
    },
    addressType: {
        type: String,
        required: true
    }
});

const paymentSchema = new mongoose.Schema({
    paymentMethod: {
        type: String,
        enum: ["COD", "Wallet", "Razorpay"],
        required: true
    },
    transactionId: {
        type: String,
        required: function () {
            return this.paymentMethod === "Razorpay" && this.paymentStatus === "Paid";
        }
    },
    razorpayOrderId: {
        type: String,
        required: function () {
            return this.paymentMethod === "Razorpay";
        }
    },
    paymentStatus: {
        type: String,
        enum: ["Pending", "Paid", "Failed"],
        required: true
    }
});

const invoiceSchema = new mongoose.Schema(
    {
        invoiceNumber: {
            type: String,
            required: true
        },
        issuedAt: {
            type: Date,
            required: true
        },
        includedItemIds: {
            type: [mongoose.Schema.Types.ObjectId],
            required: true
        }
    },
    { _id: false }
);

const orderSchema = new mongoose.Schema(
    {
        orderId: {
            type: String,
            required: true,
            unique: true
        },
        userId: {
            type: mongoose.SchemaTypes.ObjectId,
            ref: "User",
            required: true
        },
        orderItems: {
            type: [orderItemsSchema],
            required: true
        },
        subtotal: {
            type: Number,
            min: 0,
            required: true
        },
        totalOfferSavings: {
            type: Number,
            min: 0,
            default: 0
        },
        shippingCharge: {
            type: Number,
            default: 0
        },
        codCharge: {
            type: Number
        },
        couponId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Coupon"
        },
        discountAmount: {
            type: Number,
            min: 0
        },
        totalPrice: {
            type: Number,
            min: 0,
            required: true
        },
        shippingAddress: {
            type: shippingAddressSchema,
            required: true
        },
        payment: {
            type: paymentSchema,
            required: true
        },
        orderStatus: {
            type: String,
            enum: [
                "Pending",
                "Confirmed",
                "Processing",
                "Shipped",
                "Out for Delivery",
                "Delivered"
            ],
            default: function () {
                if (this.payment?.paymentMethod === "Razorpay") {
                    return "Pending";
                } else {
                    return "Confirmed";
                }
            },
            required: true
        },
        deliveredAt: {
            type: Date,
            required: function () {
                return this.orderStatus === "Delivered";
            }
        },
        // statusHistory: [{
        //     status: String,
        //     updatedAt: Date
        // }],
        estimatedDelivery: {
            type: Date
        },
        invoice: {
            type: invoiceSchema,
            default: null
        }
    },
    {
        timestamps: true
    }
);

orderSchema.index(
    { "invoice.invoiceNumber": 1 },
    {
        unique: true,
        partialFilterExpression: {
            "invoice.invoiceNumber": { $type: "string" }
        }
    }
);

const Order = mongoose.model("order", orderSchema);

export default Order;
