import mongoose from 'mongoose';

let connected = false;

export function isDbConnected() {
  return connected && mongoose.connection.readyState === 1;
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/optimus_ai';
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    connected = true;
    console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (error) {
    connected = false;
    console.warn(`MongoDB not available (${error.message}). Running without database persistence.`);
  }
}
