import mongoose from "mongoose";

const variantSchema = new mongoose.Schema({
    color: {
        type: String,
        required: true
    },
    // colorCode: {
    //     type: String,
    //     required: true
    // },
    storage: {
        type: String,
        uppercase: true,
        required: true
    },
    price: {
        type: Number,
        required: true,
        default: 0
    },
    stock: {
        type: Number,
        required: true,
        default: 0
    },
    imgUrls: {
        type: [String],
        required: true
    },
    isActive: {
        type: Boolean,
        default: true,
        required: true
    }
});

const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },
        description: {
            type: String,
            required: true
        },
        highlights: {
            type: [String],
            required: true
        },
        isActive: {
            type: Boolean,
            default: true,
            required: true
        },
        brandId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Brand",
            required: true
        },
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            required: true
        },
        variants: {
            type: [variantSchema],
            required: true
        }
    },
    {
        timestamps: true
    }
);

const Product = mongoose.model("Product", productSchema);

export default Product;
