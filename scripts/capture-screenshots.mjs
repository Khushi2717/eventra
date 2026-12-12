// Drives the real app in headless Chromium, asserts key flows, and saves docs/screenshots/*.png.
// Needs: backend + frontend running and seeded. Setup: npm i @sparticuz/chromium@131.0.1 puppeteer-core@23.10.0 (outside the repo).
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
const OUT = "/home/claude/eventra/docs/screenshots";
const BASE = "http://127.0.0.1:5173";
const browser = await puppeteer.launch({ args: [...chromium.args, "--no-sandbox"], executablePath: await chromium.executablePath(), headless: "shell" });
const results = [];
const check = (name, ok) => { results.push([name, ok]); console.log(ok ? "PASS" : "FAIL", name); };
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const shot = (n, full = true) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: full });
const text = () => page.evaluate(() => document.body.innerText);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clickText = async (sel, t) => { const h = await page.evaluateHandle((s, t) => [...document.querySelectorAll(s)].find((e) => e.textContent.trim().includes(t)), sel, t); await h.asElement().click(); };

await page.goto(BASE, { waitUntil: "networkidle0" }); await sleep(800);
check("landing public, shows hero", (await text()).includes("Your seat is waiting"));
check("landing hides event listings when logged out", (await text()).includes("See what's on near you"));
await shot("01-landing");

await page.goto(`${BASE}/events`, { waitUntil: "networkidle0" });
check("/events redirects anonymous users to login", page.url().includes("/login?next=%2Fevents"));

await page.goto(`${BASE}/register`, { waitUntil: "networkidle0" });
await page.click('button[type=submit]'); await sleep(200);
check("register shows validation errors", (await text()).includes("Enter your name") && (await text()).includes("valid email"));
await shot("02-register-validation");
const email = `priya${Date.now() % 100000}@eventra.dev`;
await page.type('input[autocomplete=name]', "Priya Sharma"); await page.type('input[type=email]', email);
await page.type('input[autocomplete=new-password]', "Passw0rd!x");
await page.click('button[aria-label="Show password"]'); check("password visibility toggle works", await page.$eval('input[autocomplete=new-password]', (e) => e.type === "text"));
await page.click('button[type=submit]'); await page.waitForFunction(() => location.pathname === "/events", { timeout: 8000 }); await sleep(1200);
check("register logs in and lands on /events", (await text()).includes("Events") && (await text()).includes("Priya Sharma"));
await shot("03-events");

await page.type('input[type=search]', "jazz"); await sleep(1500);
check("search 'jazz' narrows to 1 event", (await text()).includes("1 event") && (await text()).includes("Blue Hour Jazz"));
await shot("04-events-search");
await page.$eval('input[type=search]', (e) => (e.value = "")); 
await page.goto(`${BASE}/events?q=zzzz`, { waitUntil: "networkidle0" }); await sleep(800);
check("empty state with guidance", (await text()).includes("No events match those filters"));
await shot("05-events-empty");
await page.goto(`${BASE}/events?category=sports&max_price=1000`, { waitUntil: "networkidle0" }); await sleep(800);
check("category+price filters combine (Derby, ₹750)", (await text()).includes("Southern Derby") && !(await text()).includes("Hamlet"));

await page.goto(`${BASE}/events?q=jazz`, { waitUntil: "networkidle0" }); await sleep(800);
await page.click('a[href^="/events/"]'); await page.waitForSelector('button[aria-label="More tickets"]');
check("detail shows only 5 seats left", (await text()).includes("Only 5 left"));
await page.click('button[aria-label="More tickets"]'); await sleep(200);
check("total = 2 x 1,200", (await text()).includes("₹2,400"));
await shot("06-event-detail");
await clickText("button", "Book 2 tickets"); await page.waitForSelector('[role=dialog]'); await sleep(400);
check("confirmation dialog shown", (await text()).includes("Confirm your booking"));
await shot("07-booking-confirm", false);
await clickText('[role=dialog] button', "Confirm booking"); await sleep(1500);
check("booking succeeds, reference shown", /Booking confirmed\. Reference EVT-/.test(await text()));
check("seats decreased 5 -> 3", (await text()).includes("Only 3 left"));
await shot("08-booking-success");

await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" }); await sleep(800);
check("My bookings lists confirmed booking", (await text()).includes("Confirmed") && (await text()).includes("₹2,400"));
await shot("09-my-bookings");
await clickText("button", "Cancel booking"); await page.waitForSelector('[role=dialog]'); await sleep(400);
await shot("10-cancel-confirm", false);
await clickText('[role=dialog] button', "Cancel booking"); await sleep(1500);
check("cancellation marks booking cancelled", (await text()).includes("Cancelled") && (await text()).includes("Seats returned"));
await page.goto(`${BASE}/events?q=jazz`, { waitUntil: "networkidle0" }); await sleep(800);
check("seats restored 3 -> 5", (await text()).includes("Only 5 left"));

await page.goto(`${BASE}/events?q=stand-up`, { waitUntil: "networkidle0" }); await sleep(800);
await page.click('a[href^="/events/"]'); await sleep(1000);
check("sold-out event: Book button disabled", await page.$$eval("button", (bs) => bs.some((b) => b.textContent.trim() === "Sold out" && b.disabled)));
await shot("11-sold-out");

await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" }); await sleep(500);
check("regular user blocked from /admin", (await text()).includes("Admins only"));
await clickText("button", "Sign out"); await sleep(500);
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.type('input[type=email]', "admin@eventra.dev"); await page.type('input[autocomplete=current-password]', "Eventra#2026");
await shot("12-login", false);
await page.click('button[type=submit]'); await page.waitForFunction(() => location.pathname === "/events", { timeout: 8000 });
await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" }); await sleep(1200);
check("admin dashboard loads stats + events table", (await text()).includes("Admin dashboard") && (await text()).includes("Tickets sold") && (await text()).includes("Cubbon Park 10K"));
await shot("13-admin");
await clickText("button", "New event"); await page.waitForSelector('[role=dialog]'); await sleep(400);
await shot("14-admin-create", false);
await page.type('[role=dialog] input:nth-of-type(1)', "x"); 
await clickText('[role=dialog] button', "Create event"); await sleep(300);
check("event form validates required fields", (await text()).includes("Enter a venue"));
await page.keyboard.press("Escape"); await sleep(200);

// Mobile
await page.setViewport({ width: 390, height: 844, isMobileScreen: true, hasTouch: true });
await page.goto(`${BASE}/events`, { waitUntil: "networkidle0" }); await sleep(1000);
await shot("15-mobile-events");
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
check("no horizontal overflow on 390px mobile", !overflow);
await page.click('button[aria-label="Open menu"]'); await sleep(300);
await shot("16-mobile-menu", false);
await browser.close();
const failed = results.filter(([, ok]) => !ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
console.log("browser console/page errors:", errors.length ? errors.slice(0, 5) : "none");
