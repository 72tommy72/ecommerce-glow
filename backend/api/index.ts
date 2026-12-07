import serverless from "serverless-http";
import { createApp } from "../src/app.js";
import { connectDB } from "../src/config/database.js";
import { assertRequiredEnv } from "../src/config/env.js";
import { initPassport } from "../src/config/passport.js";

assertRequiredEnv();
await connectDB();
await initPassport();

export default serverless(createApp());
