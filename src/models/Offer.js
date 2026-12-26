import mongoose from "mongoose";

const offerSchema = new mongoose.Schema(
    {
        offerName: {
            type: String,
            trim: true,
            required: true
        },
        description: {
            type: String,
            trim: true,
            required: true
        },
        offerType: {
            type: String,
            required: true,
            enum: ["product", "category"]
        },
        productIds: {
            type: [
                {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Product"
                }
            ],
            default: [],
            validate: {
                validator(value) {
                    if (!Array.isArray(value)) {
                        return false;
                    }

                    if (this.offerType === "product" && value.length === 0) {
                        return false;
                    }

                    if (this.offerType === "category" && value.length !== 0) {
                        return false;
                    }

                    const hasValidIds = value.every((id) => {
                        return mongoose.isObjectIdOrHexString(id);
                    });

                    if (!hasValidIds) {
                        return false;
                    }

                    const ids = value.map((id) => id.toString());

                    const uniqueIds = new Set(ids);

                    if (uniqueIds.size !== value.length) {
                        return false;
                    }

                    return true;
                },
                message:
                    "Product offers must contain unique, valid product IDs. Category offers must not contain product IDs."
            }
        },
        categoryIds: {
            type: [
                {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Category"
                }
            ],
            default: [],
            validate: {
                validator(value) {
                    if (!Array.isArray(value)) {
                        return false;
                    }

                    if (this.offerType === "category" && value.length === 0) {
                        return false;
                    }

                    if (this.offerType === "product" && value.length !== 0) {
                        return false;
                    }

                    const hasValidIds = value.every((id) => {
                        return mongoose.isObjectIdOrHexString(id);
                    });

                    if (!hasValidIds) {
                        return false;
                    }

                    const ids = value.map((id) => id.toString());

                    const uniqueIds = new Set(ids);

                    if (uniqueIds.size !== value.length) {
                        return false;
                    }

                    return true;
                },
                message:
                    "Category offers must contain unique, valid category IDs. Product offers must not contain category IDs."
            }
        },
        discountValue: {
            type: Number,
            required: true,
            validate: {
                validator(value) {
                    if (!Number.isFinite(value) || value <= 0) {
                        return false;
                    }

                    return value < 100;
                },
                message: "Discount percentage must be greater than 0 and less than 100."
            }
        },
        maximumDiscount: {
            type: Number,
            validate: {
                validator(value) {
                    if (value == null) {
                        return true;
                    }

                    if (!Number.isFinite(value) || value <= 0) {
                        return false;
                    }

                    return true;
                },
                message: "Maximum discount must be a positive number."
            }
        },
        startDate: {
            type: Date,
            required: true
        },
        endDate: {
            type: Date,
            required: true,
            validate: {
                validator(value) {
                    return value > this.startDate;
                },
                message: "The end date should be later than the start date."
            }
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

const Offer = mongoose.model("Offer", offerSchema);

export default Offer;
