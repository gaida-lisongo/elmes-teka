import mongoose from 'mongoose';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongoose: MongooseCache | undefined;
}

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

async function connectToDb(): Promise<typeof mongoose> {
  const MONGODB_URI = process.env.MONGO_URI;

  if (!MONGODB_URI) {
    throw new Error(
      "Veuillez définir la variable d'environnement MONGO_URI dans votre fichier .env.local"
    );
  }

  if (cached!.conn) {
    return cached!.conn;
  }

  if (!cached!.promise) {
    // En production, Mongoose ne vérifie plus les index à chaque démarrage d'instance :
    // la première écriture de chaque instance serverless attendait plusieurs secondes.
    // Les index se créent avec POST /api/admin/sync-indexes (administrateur plateforme).
    const production = process.env.NODE_ENV === "production";
    const opts = {
      bufferCommands: false,
      autoIndex: !production,
      autoCreate: !production,
    };

    cached!.promise = mongoose.connect(MONGODB_URI, opts).then((mongooseInstance) => {
      console.log('🔹 [MongoDB] Nouvelle connexion établie avec succès.');
      return mongooseInstance;
    });
  }

  try {
    cached!.conn = await cached!.promise;
  } catch (e) {
    cached!.promise = null;
    console.error('❌ [MongoDB] Échec de la connexion à la base de données:', e);
    throw e;
  }

  return cached!.conn;
}

export default connectToDb;