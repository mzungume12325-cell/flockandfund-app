"use client";

import { useEffect, useMemo, useState } from "react";
import { parseAnnouncementConfig } from "@churchapps/apphelper/website";
import { wholeDays } from "@/helpers/announcementDates";

// The church's announcement bar, or null. One with dates waits for the browser: the server's clock may be on another day.
export const useAnnouncement = (raw?: string | null) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  return useMemo(() => {
    const config = wholeDays(parseAnnouncementConfig(raw ?? null));
    return config && (config.startDate || config.endDate) && !mounted ? null : config;
  }, [raw, mounted]);
};
