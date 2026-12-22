// Flock & Fund: a repeating event saved with an "ends on" date used to stop at noon that day, which dropped an evening
// event's last meeting. Our own code and the server read such a series as lasting the whole day (src/helpers/recurrenceRule.ts,
// RecurrenceHelper on the server). The month calendars from the shared package read the rule themselves, so this gives the
// package the same reading. Run by brand-apphelper.cjs (at install and before each build), safe to run twice.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "../node_modules/@churchapps/helpers/dist/EventHelper.js");
const MARK = "/* flock-and-fund: ends on the whole day */";
const LINE = /(const options = \{ \.\.\.RR\.parseString\(event\.recurrenceRule \|\| ""\) \};)/;

const fixText = (text) => text.includes(MARK) ? text : text.replace(LINE, `$1
        ${MARK}
        if (options.until && !options.until.getUTCSeconds()) options.until.setUTCHours(23, 59, 59, 0);`);

const patch = (file = FILE) => {
  if (!fs.existsSync(file)) return false;
  const before = fs.readFileSync(file, "utf8");
  const after = fixText(before);
  if (!after.includes(MARK)) {
    console.warn("series-end-day: @churchapps/helpers changed shape. The month calendars may leave out the last evening of older repeating events until tools/series-end-day.cjs is updated.");
    return false;
  }
  if (after !== before) { fs.writeFileSync(file, after); console.log("series-end-day: older repeating events now include their last day in the month calendars."); }
  return true;
};

module.exports = { patch, fixText };
