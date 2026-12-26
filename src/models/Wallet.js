import mongoose from "mongoose";

const walletSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.SchemaTypes.ObjectId,
            ref: "User",
            required: true
        },
        balance: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        }
    },
    {
        timestamps: true
    }
);

walletSchema.index({ userId: 1 }, { unique: true });

const Wallet = new mongoose.model("Wallet", walletSchema);

export default Wallet;
