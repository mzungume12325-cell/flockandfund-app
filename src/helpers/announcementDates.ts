// The announcement bar's dates are whole days ("2026-12-24"), but the shared banner reads them as midnight UTC, which is
// 6 PM the evening before in Chicago. This gives it the start and the end of those days on the visitor's own clock.
// Unit tests: tests/unit/announcementDates.test.ts.
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const wholeDays = <T extends { startDate?: string; endDate?: string }>(config: T | null): T | null => {
  if (!config) return config;
  const result = { ...config };
  if (config.startDate && DAY.test(config.startDate)) result.startDate = config.startDate + "T00:00:00";
  if (config.endDate && DAY.test(config.endDate)) result.endDate = config.endDate + "T23:59:59";
  return result;
};
