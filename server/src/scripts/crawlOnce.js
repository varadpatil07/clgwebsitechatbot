import dotenv from "dotenv";
import { crawlAndBroadcast } from "../services/updateWatcher.js";

dotenv.config();

const siteUrl = process.env.SITE_URL || "https://www.adshindecoe.edu.in/";
const maxPages = Number(process.env.MAX_PAGES || 50);

const result = await crawlAndBroadcast({ siteUrl, maxPages });
console.log(JSON.stringify(result, null, 2));
