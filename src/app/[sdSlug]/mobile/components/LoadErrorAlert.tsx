"use client";

import React from "react";
import { Box, Button } from "@mui/material";
import { Locale } from "@churchapps/apphelper";
import { QuietEmpty } from "./kit";

// The one way a screen says it could not load: plain words (never the server's text) and a Try again button big enough
// for a thumb. `message` swaps in a screen's own sentence.
export const LoadErrorAlert = ({ onRetry, message }: { onRetry: () => void; message?: React.ReactNode }) => (
  <Box role="alert" data-testid="load-error" sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
    <QuietEmpty>{message || Locale.label("mobile.screens.sermonsLoadErrorBody")}</QuietEmpty>
    <Button variant="outlined" onClick={onRetry} data-testid="load-error-retry">{Locale.label("mobile.sermons.tryAgain")}</Button>
  </Box>
);
