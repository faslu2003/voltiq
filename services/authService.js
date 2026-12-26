import User from "../src/models/User.js";

import { OAuth2Client } from "google-auth-library";
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

import bcrypt from "bcrypt";
import crypto from "node:crypto";
import * as mailer from "../utils/mailer.js";

export const signup = async (body) => {
    const { fullName, email, phoneNumber, password, confirmPassword } = body;

    if (!fullName && !email && !phoneNumber && !password && !confirmPassword) {
        return {
            success: false,
            message: "Please fill in all the fields."
        };
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
        return {
            success: false,
            message: "An account with this email already exists."
        };
    }

    const existingPhoneNumber = await User.findOne({ phoneNumber });

    if (existingPhoneNumber) {
        return {
            success: false,
            message: "This phone number is already associated with an account."
        };
    }

    if (!fullName) {
        return {
            success: false,
            message: "Please enter your full name."
        };
    }

    const nameRegex = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
    if (!nameRegex.test(fullName)) {
        return {
            success: false,
            message: "Please enter a valid name."
        };
    }

    if (!email) {
        return {
            success: false,
            message: "Please enter your email address."
        };
    }

    const emailRegex =
        /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;
    if (!emailRegex.test(email)) {
        return {
            success: false,
            message: "Please enter a valid email address."
        };
    }

    if (!phoneNumber) {
        return {
            success: false,
            message: "Please enter your phone number."
        };
    }

    const phoneNumRegex = /^[6-9]\d{9}$/;
    if (!phoneNumRegex.test(phoneNumber)) {
        return {
            success: false,
            message: "Please enter a valid 10-digit phone number."
        };
    }

    if (!password) {
        return {
            success: false,
            message: "Please enter your password."
        };
    }

    if (!confirmPassword) {
        return {
            success: false,
            message: "Please confirm your password."
        };
    }

    if (password !== confirmPassword) {
        return {
            success: false,
            message: "Passwords do not match."
        };
    }

    const passwordRegex =
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&^#()_\-+=])[A-Za-z\d@$!%*?&^#()_\-+=]{8,}$/;
    if (!passwordRegex.test(password)) {
        return {
            success: false,
            message:
                "Password must be at least 8 characters long and include at least one uppercase letter, one lowercase letter, one number, and one special character."
        };
    }

    function generateOTP() {
        return Math.floor(100000 + Math.random() * 900000).toString();
    }
    const otp = generateOTP();
    console.log("OTP:", otp);

    await mailer.sendOTP(email, otp);

    const hashedPassword = await bcrypt.hash(password, 10);

    return {
        success: true,
        pendingUser: {
            fullName,
            email,
            phoneNumber,
            hashedPassword
        },
        otp,
        otpExpiry: Date.now() + 3 * 60 * 1000,
        resendOtpExpiry: Date.now() + 60 * 1000
    };
};

export const signupVerification = async (body, session) => {
    const enteredOTP = Object.values(body).join("");

    if (Date.now() > session.otpExpiry) {
        return {
            success: false,
            message: "OTP has expired."
        };
    }

    if (enteredOTP !== session.otp) {
        return {
            success: false,
            message: "Entered OTP is invalid."
        };
    }

    if (!session.pendingUser) {
        return {
            success: false,
            message: "Signup session expired. Please sign up again."
        };
    }

    const { fullName, email, phoneNumber, hashedPassword } = session.pendingUser;

    await User.create({
        fullName,
        email,
        phoneNumber,
        password: hashedPassword
    });

    delete session.pendingUser;
    delete session.otp;
    delete session.otpExpiry;

    return {
        success: true,
        message: "Account created successfully."
    };
};

export const signin = async (body) => {
    const { email, password } = body;

    if (!email) {
        return {
            success: false,
            message: "Please enter your email address."
        };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return {
            success: false,
            message: "Please enter a valid email address."
        };
    }

    if (!password) {
        return {
            success: false,
            message: "Please enter your password."
        };
    }

    const user = await User.findOne({ email: email });

    if (!user) {
        return {
            success: false,
            message: "Invalid email or password."
        };
    }

    if (user.role !== "user") {
        return {
            success: false,
            message: "Unauthorized access."
        };
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
        return {
            success: false,
            message: "Invalid email or password."
        };
    }

    if (user.isBlocked) {
        return {
            success: false,
            message: "Your account has been blocked. Please contact support."
        };
    }

    return {
        success: true,
        user
    };
};

export const googleAuth = async (credential) => {
    const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();

    const googleId = payload.sub;
    const email = payload.email;
    const fullName = payload.name;
    const profileImgUrl = payload.picture;

    console.log("GOOGLE USER:", {
        googleId,
        email,
        fullName,
        profileImgUrl
    });

    return {
        success: true,
        googleId,
        email,
        fullName,
        profileImgUrl
    };
};

export const googleSignin = async (googleUser) => {
    const { googleId, email, fullName, profileImgUrl } = googleUser;

    let user;

    user = await User.findOne({ googleId });

    if (user) {
        return {
            success: true,
            user
        };
    }

    user = await User.findOne({ email });

    if (user) {
        if (user.role !== "user") {
            return {
                success: false,
                message: "Unable to sign in with Google."
            };
        }

        if (user.authProvider === "local") {
            ((user.googleId = googleId),
                (user.profileImgUrl = user.profileImgUrl || profileImgUrl));

            await user.save();

            return {
                success: true,
                user
            };
        }

        return {
            success: false,
            message: "Unable to sign in with Google."
        };
    }

    user = await User.create({
        googleId,
        fullName,
        email,
        profileImgUrl,
        authProvider: "google"
    });

    return {
        success: true,
        user
    };
};

export const forgotPassword = async (body) => {
    const { email } = body;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return {
            success: false,
            message: "Please enter a valid email address."
        };
    }

    const user = await User.findOne({ email: email });

    if (!user) {
        return {
            success: false,
            message: "The entered email is incorrect."
        };
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");

    await User.updateOne(
        { _id: user._id },
        { resetPasswordToken: hashedToken, resetPasswordExpires: Date.now() + 15 * 60 * 1000 }
    );

    const resetLink = `http://localhost:3000/signin/password/reset/${resetToken}`;

    await mailer.sendPasswordResetLink(email, resetLink);

    return {
        success: true,
        message: "Reset link has been sent to your email."
    };
};

export const validateResetToken = async (token) => {
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
        return {
            success: false,
            message: "This reset link is inavlid or has expired"
        };
    }

    return {
        success: true
    };
};

export const resetPassword = async (token, body) => {
    const { newPassword, confirmPassword } = body;

    if (!newPassword) {
        return {
            success: false,
            message: "Please enter your new password."
        };
    }

    if (!confirmPassword) {
        return {
            success: false,
            message: "Please confirm your new password."
        };
    }

    if (newPassword !== confirmPassword) {
        return {
            success: false,
            message: "Passwords do not match."
        };
    }

    const passwordRegex =
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&^#()_\-+=])[A-Za-z\d@$!%*?&^#()_\-+=]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
        return {
            success: false,
            message:
                "Password must be at least 8 characters long and include at least one uppercase letter, one lowercase letter, one number, and one special character."
        };
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
        return {
            success: false,
            message: "This reset link is invalid or has expired."
        };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await User.updateOne(
        { _id: user._id },
        { password: hashedPassword, resetPasswordToken: null, resetPasswordExpires: null }
    );

    return {
        success: true,
        message: "Password reset successfully."
    };
};
