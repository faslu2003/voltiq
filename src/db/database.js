import mongoose from 'mongoose';


async function connectDB() {

    await mongoose.connect('mongodb://localhost:27017/voltiq?replicaSet=rs0');

    console.log("connected to database");
}


export default connectDB;