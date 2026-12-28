import mongoose from 'mongoose';

let connected = false;
let connectPromise = null;

export function isDbConnected() {
  return connected && mongoose.connection.readyState === 1;
}

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    connected = true;
    return;
  }

  if (connectPromise) {
    return connectPromise;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/optimus_ai';
  connectPromise = mongoose
    .connect(uri, { serverSelectionTimeoutMS: 3000 })
    .then(() => {
      connected = true;
      console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
    })
    .catch((error) => {
      connected = false;
      console.warn(`MongoDB not available (${error.message}). Running without database persistence.`);
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
}
