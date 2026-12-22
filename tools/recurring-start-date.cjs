// Flock & Fund: the shared giving forms read a picked start date ("2027-01-01") as midnight UTC, which is the evening of
// December 31 in the US: the field jumped back a day and every gift was taken the evening before. This makes them read it
// as that day at noon where the donor is; picking today still starts the gift at once. Our own GiveForm is not involved.
// Run by brand-apphelper.cjs (at install and before each build), safe to run twice. If the package changes shape it says
// so instead of guessing.
const fs = require("fs");
const path = require("path");

const DONATIONS = path.join(__dirname, "../node_modules/@churchapps/apphelper/dist/donations");
const MARK = "/* flock-and-fund: start on the picked day */";
const FORMS = [
  "components/MultiGatewayDonationForm.js",
  "providers/stripe/NonAuthDonationInner.js",
  "providers/paypal/PayPalNonAuthDonationInner.js",
  "providers/paystack/PaystackNonAuthDonationInner.js",
  "providers/kingdomfunding/KingdomFundingNonAuthDonationInner.js"
];

const anchorFrom = (v) => `billing_cycle_anchor = ${MARK} ${v} && DateHelper.formatHtml5Date(DateHelper.toDate(${v})) !== DateHelper.formatHtml5Date(new Date()) ? +DateHelper.toDate(${v}) : +new Date();`;

const fixText = (text) => text
  .replace(/billing_cycle_anchor = (startDate|value) \? \+new Date\(\1\) : \+new Date\(\);/g, (_m, v) => anchorFrom(v))
  .replace(/DateHelper\.formatHtml5Date\(startDate \? new Date\(startDate\) : new Date\(\)\)/g, "DateHelper.formatHtml5Date(startDate || new Date())");

// Both forms must import DateHelper, take the start from the picked day, and never hand the raw text to new Date().
const isFixed = (text) => text.includes(MARK) && /import \{[^}]*\bDateHelper\b/.test(text) && !/new Date\((startDate|value)\)/.test(text);

const patch = (dir = DONATIONS) => {
  let changed = 0;
  const failed = [];
  if (!fs.existsSync(dir)) return { changed, failed };
  for (const name of FORMS) {
    const file = path.join(dir, name);
    const before = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    const after = fixText(before);
    if (!isFixed(after)) { failed.push(name); continue; }
    if (after !== before) { fs.writeFileSync(file, after); changed++; }
  }
  if (failed.length) console.warn(`recurring-start-date: apphelper's ${failed.join(", ")} changed shape. A recurring gift with a chosen start date may begin the evening before until tools/recurring-start-date.cjs is updated.`);
  if (changed) console.log(`recurring-start-date: ${changed} giving form(s) now start a recurring gift on the picked day.`);
  return { changed, failed };
};

module.exports = { patch, fixText };
