import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
    {
        couponCode: {
            type: String,
            uppercase: true,
            trim: true,
            match: /^[A-Z0-9_-]+$/,
            required: true,
            unique: true
        },
        description: {
            type: String,
            trim: true
        },
        discountType: {
            type: String,
            enum: ["flat", "percentage"],
            required: true
        },
        discountValue: {
            type: Number,
            validate: {
                validator(value) {
                    if (!Number.isFinite(value) || value <= 0) return false;
                    if (this.discountType === "percentage") return value <= 100;

                    return true;
                },
                message:
                    "Discount must be greater than zero and cannot exceed 100% for percentage coupons."
            },
            required: true
        },
        minimumPurchase: {
            type: Number,
            validate: {
                validator(value) {
                    return Number.isFinite(value) && value >= 0;
                }
            },
            required: true
        },
        maximumDiscount: {
            type: Number,
            default: null,
            validate: {
                validator(value) {
                    if (value == null) return true;
                    return Number.isFinite(value) && value > 0;
                },
                message: "Maximum discount must be greater than zero."
            }
        },
        usageLimit: {
            type: Number,
            default: null,
            validate: {
                validator(value) {
                    if (value == null) return true;
                    return Number.isSafeInteger(value) && value > 0;
                },
                message: "Coupon usage limit should be greater than 0."
            }
        },
        perUserLimit: {
            type: Number,
            validate: {
                validator(value) {
                    return (
                        Number.isInteger(value) &&
                        value >= 1 &&
                        value <= (this.usageLimit ?? Infinity)
                    );
                },
                message: "Invalid per-user usage limit."
            },
            required: true
        },
        usedCount: {
            type: Number,
            min: 0,
            default: 0
        },
        startDate: {
            type: Date,
            required: true
        },
        expiryDate: {
            type: Date,
            validate: {
                validator(value) {
                    if (value === null) return true;
                    return value > this.startDate;
                },
                message: "The expiry date should be later than the start date."
            },
            default: null
        },
        firstOrderOnly: {
            type: Boolean,
            default: false
        },
        isActive: {
            type: Boolean,
            default: true,
            required: true
        }
    },
    {
        timestamps: true
    }
);

const Coupon = mongoose.model("Coupon", couponSchema);

export default Coupon;
