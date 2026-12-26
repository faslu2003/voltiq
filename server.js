import "dotenv/config";

process.env.TZ = "Asia/Kolkata";

const { default: app } = await import("./src/app.js");
const { default: connectDB } = await import("./src/db/database.js");

connectDB();

app.listen(3000, () => {
    console.log("server running on port 3000");
});
