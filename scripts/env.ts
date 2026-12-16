import { existsSync } from "node:fs";
/** Load .env for CLI scripts (Node 22+ built-in). */
if (existsSync(".env")) process.loadEnvFile(".env");
