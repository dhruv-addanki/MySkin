import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config();

export const config = {
  apiHost: process.env.API_HOST ?? "0.0.0.0",
  apiPort: Number(process.env.API_PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET ?? "dev-only-change-me",
  publicApiUrl: process.env.PUBLIC_API_URL ?? "http://localhost:4000",
  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  openaiModel: process.env.OPENAI_MODEL ?? "gpt-5-mini",
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "./uploads")
};

if (!config.databaseUrl) {
  throw new Error("DATABASE_URL is required");
}
