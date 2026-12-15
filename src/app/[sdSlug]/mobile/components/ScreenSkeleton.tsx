"use client";

import { Box } from "@mui/material";
import { Locale } from "@churchapps/apphelper";
import { mobileTheme } from "./mobileTheme";
import { Plate, PlateSection } from "./kit";

const Bar = ({ width, height = 14 }: { width: string; height?: number }) => (
  <Box sx={{ width, height, borderRadius: "4px", bgcolor: mobileTheme.colors.surfaceVariant, "& + &": { mt: "10px" } }} />
);

export function ScreenSkeleton() {
  return (
    <Box aria-busy="true">
      <Box sx={{ px: { xs: "16px", md: 0 }, pt: { xs: "4px", md: 0 }, pb: { xs: "18px", md: "24px" } }}>
        <Bar width="45%" height={32} />
      </Box>
      <Plate>
        {[0, 1, 2].map((i) => (
          <PlateSection key={i}>
            <Bar width="30%" height={12} />
            <Bar width="85%" />
            <Bar width="60%" />
          </PlateSection>
        ))}
      </Plate>
    </Box>
  );
}

// Rows still loading inside a card: grey bars in the shape of the list, read out once as "Loading".
export function RowsSkeleton({ rows = 3, testId }: { rows?: number; testId?: string }) {
  return (
    <Box aria-busy="true" role="status" aria-label={Locale.label("mobile.screens.loading")} data-testid={testId || "rows-skeleton"}>
      {Array.from({ length: rows }, (_, i) => (
        <Box key={i} sx={{ display: "flex", alignItems: "center", gap: "12px", minHeight: 56, "& + &": { borderTop: `1px solid ${mobileTheme.colors.border}` } }}>
          <Box sx={{ width: 36, height: 36, borderRadius: "10px", flex: "none", bgcolor: mobileTheme.colors.surfaceVariant }} />
          <Box sx={{ flex: 1 }}>
            <Bar width={i % 2 ? "55%" : "70%"} />
            <Bar width="35%" height={11} />
          </Box>
        </Box>
      ))}
    </Box>
  );
}
