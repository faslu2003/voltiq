import mongoose from "mongoose";
const { Schema } = mongoose;

const addressSchema = new Schema(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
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
        },
        isDefault: {
            type: Boolean,
            required: true
        }
    },
    {
        timestamps: true
    }
);

const Address = mongoose.model("Address", addressSchema);

export default Address;
