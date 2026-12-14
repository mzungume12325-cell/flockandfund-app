"use client";

// Flock & Fund: the white list cards of the member app's Me, Directory and Check in screens
// (Figma list row 52:13, me 52:186, directory 55:444). A card holds rows parted by hairlines; a row is a link,
// a button or plain words, at least 48px high so a finger finds it.
import React from "react";
import Link from "next/link";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { mobileTheme, onBackgroundVars } from "./mobileTheme";

const tc = mobileTheme.colors;

export const cardSx = { bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px", boxSizing: "border-box" } as const;
export const pressSx = { transition: "background-color 160ms ease, opacity 140ms ease", "&:active": { bgcolor: tc.surfaceVariant }, "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: -2 } } as const;
// PageHead brings the page padding of the older screens; inside these screens the column already has it.
export const headSx = { px: { xs: 0, md: 0 }, pt: { xs: 0, md: 0 }, pb: { xs: 0, md: 0 } } as const;
export const screenSx = { display: "flex", flexDirection: "column", gap: "16px", px: { xs: "16px", md: 0 }, pt: { xs: "4px", md: 0 }, pb: "24px", maxWidth: { md: 640 }, minWidth: 0 } as const;

/** The small capital label above a card, written on the page itself. */
export const SectionLabel = ({ children, id, component = "h2" }: { children: React.ReactNode; id?: string; component?: React.ElementType }) => (
  <Typography component={component} id={id} sx={{ ...onBackgroundVars, fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.textSecondary, m: 0 }}>
    {children}
  </Typography>
);

/** A labelled group: the label, then whatever belongs under it (usually one ListCard). */
export const ListSection = ({ title, children, testId, action }: { title: React.ReactNode; children: React.ReactNode; testId?: string; action?: React.ReactNode }) => {
  const id = React.useId();
  return (
    <Box component="section" aria-labelledby={id} data-testid={testId} sx={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
      <Box sx={{ ...onBackgroundVars, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: 16 }}>
        <SectionLabel id={id}>{title}</SectionLabel>
        {action}
      </Box>
      {children}
    </Box>
  );
};

export const ListCard = ({ children, sx, ...rest }: { children: React.ReactNode; sx?: SxProps<Theme> } & Omit<React.HTMLAttributes<HTMLDivElement>, "color">) => (
  <Box sx={[{ ...cardSx, overflow: "hidden", display: "flex", flexDirection: "column", "&& > * + *": { borderTop: `1px solid ${tc.border}` } }, ...(Array.isArray(sx) ? sx : [sx])]} {...rest}>
    {children}
  </Box>
);

interface RowProps {
  href?: string;
  /** A plain anchor instead of an in-app link: for leaving the app (sign out, phone, mail). */
  plainLink?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  leading?: React.ReactNode;
  label: React.ReactNode;
  /** A second, quieter line under the label. With it the label is set in semibold. */
  line?: React.ReactNode;
  /** The quiet words on the right ("12 gifts"). */
  value?: React.ReactNode;
  trailing?: React.ReactNode;
  chevron?: boolean;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/** Figma "Member / List row": words on the left, a quiet value and a chevron on the right. */
export const ListRow = ({ href, plainLink, onClick, leading, label, line, value, trailing, chevron, disabled, sx, ...rest }: RowProps & Omit<React.HTMLAttributes<HTMLElement>, "onClick" | "color">) => {
  const interactive = !!(href || onClick);
  const style: SxProps<Theme> = [
    {
      display: "flex",
      alignItems: "center",
      gap: "8px",
      minHeight: line || leading ? 56 : 48,
      pl: "12px",
      pr: chevron ? "8px" : "12px",
      py: line || leading ? "8px" : "12px",
      width: "100%",
      boxSizing: "border-box",
      textAlign: "left",
      textDecoration: "none",
      color: "inherit",
      bgcolor: "transparent",
      border: 0,
      borderRadius: 0,
      font: "inherit",
      cursor: interactive && !disabled ? "pointer" : "default",
      ...(interactive ? pressSx : {})
    },
    ...(Array.isArray(sx) ? sx : [sx])
  ];
  const body = (
    <>
      {leading}
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
        <Typography component="span" sx={{ display: "block", fontSize: 15, lineHeight: "22px", fontWeight: line ? 600 : 400, color: tc.text, overflowWrap: "anywhere" }}>{label}</Typography>
        {line && <Typography component="span" sx={{ display: "block", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>{line}</Typography>}
      </Box>
      {value && <Typography component="span" sx={{ flex: "none", maxWidth: "50%", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</Typography>}
      {trailing}
      {chevron && <ChevronRightIcon aria-hidden sx={{ flex: "none", fontSize: 20, color: tc.textSecondary }} />}
    </>
  );
  if (href && plainLink) return <Box component="a" href={href} onClick={onClick} sx={style} {...rest}>{body}</Box>;
  if (href) return <Box component={Link} href={href} onClick={onClick} sx={style} {...rest}>{body}</Box>;
  if (onClick) return <Box component="button" type="button" onClick={onClick} disabled={disabled} sx={style} {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}>{body}</Box>;
  return <Box sx={style} {...rest}>{body}</Box>;
};

/** A round picture, or initials on the quiet brand tint (Figma directory avatar). */
export const RoundAvatar = ({ src, initials, size = 40, strong }: { src?: string | null; initials: string; size?: number; strong?: boolean }) => {
  const [failed, setFailed] = React.useState(false);
  return (
    <Box aria-hidden sx={{ width: size, height: size, flex: "none", borderRadius: "50%", overflow: "hidden", bgcolor: strong ? tc.primary : tc.chip, color: strong ? tc.onPrimary : tc.primary, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size >= 56 ? 20 : 13, lineHeight: size >= 56 ? "28px" : "18px", fontWeight: size >= 56 ? 600 : 500, letterSpacing: size >= 56 ? "-0.2px" : 0 }}>
      {src && !failed
        ? <Box component="img" src={src} alt="" loading="lazy" onError={() => setFailed(true)} sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        : initials}
    </Box>
  );
};

/** A plain-words notice: red for something that went wrong, quiet for something to know. */
export const Notice = ({ tone, children, testId }: { tone: "error" | "info"; children: React.ReactNode; testId?: string }) => (
  <Typography role={tone === "error" ? "alert" : "status"} data-testid={testId} sx={{ ...onBackgroundVars, fontSize: 14.5, lineHeight: "21px", fontWeight: tone === "error" ? 600 : 400, color: tone === "error" ? tc.error : tc.textSecondary }}>
    {children}
  </Typography>
);
