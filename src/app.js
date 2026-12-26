import "dotenv/config";

import express from "express";
const app = express();

import methodOverride from "method-override";

import nocache from "nocache";
app.use(nocache());

app.use(express.static("public"));
app.set("view engine", "ejs");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static("uploads"));

import session from "express-session";
app.use(
    session({
        name: "voltiq.sid",
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: { secure: false, httpOnly: true, rolling: true }
    })
);

app.use(methodOverride("_method"));
// app.use(methodOverride((req) => {
//     return req.body?._method;
// }));

import adminRoutes from "../routes/adminRoutes.js";
app.use("/admin", adminRoutes);

import userRoutes from "../routes/userRoutes.js";
app.use("/", userRoutes);

export default app;
