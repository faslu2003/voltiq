import mongoose from "mongoose";

const walletTransactionSchema = new mongoose.Schema(
    {
        walletId: {
            type: mongoose.SchemaTypes.ObjectId,
            ref: "Wallet",
            required: true
        },
        userId: {
            type: mongoose.SchemaTypes.ObjectId,
            ref: "User",
            required: true
        },
        type: {
            type: String,
            enum: ["Debit", "Credit"],
            required: true
        },
        amount: {
            type: Number,
            min: 0,
            required: true
        },
        source: {
            type: String,
            enum: ["Refund", "Purchase"],
            required: true
        },
        description: {
            type: String,
            trim: true
        },
        status: {
            type: String,
            enum: ["Pending", "Completed", "Failed"],
            required: true
        }
    },
    {
        timestamps: true
    }
);

const WalletTransaction = new mongoose.model("WalletTransaction", walletTransactionSchema);

export default WalletTransaction;
