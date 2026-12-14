"use client";

// Flock & Fund: Delete my account, built from the Figma design (confirm 95:245, refused 95:285, done 95:328). Opened
// from Me as /mobile/me?view=deleteAccount. It says plainly what goes (the sign-in) and what stays with the church
// (the person record and giving history), asks for the word DELETE, then sends DELETE /membership/users once. The
// server refuses with a sentence when this is the church's only Domain Admin; that sentence is shown as it came.
// Apple asks for this in any app where people can make an account (App Store Review Guideline 5.1.1(v)).
import React, { useContext, useRef, useState } from "react";
import Link from "next/link";
import { Box, Button, TextField, Typography } from "@mui/material";
import { useCookies } from "react-cookie";
import { useQueryClient } from "@tanstack/react-query";
import { ApiHelper, Locale, UserHelper } from "@churchapps/apphelper";
import UserContext from "@/context/UserContext";
import { clearAppBadge, PersonHelper } from "@/helpers";
import { clearMobileQueryCache } from "../../MobileQueryProvider";
import { mobileTheme } from "../mobileTheme";
import { BackVerb, PageHead, SignInPrompt } from "../kit";
import { cardSx, headSx, screenSx } from "../ListCard";
import { deleteConfirmed, deleteRefusal } from "../../helpers/memberRest";
import { dotLine } from "../../helpers/memberMe";

const tc = mobileTheme.colors;

const Bullets = ({ items }: { items: string[] }) => (
  <Box component="ul" sx={{ m: 0, pl: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
    {items.map((t) => <Typography key={t} component="li" sx={{ fontSize: 15, lineHeight: "22px", color: tc.text }}>{t}</Typography>)}
  </Box>
);

const headingSx = { fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", m: 0 } as const;

export const DeleteAccountPage = ({ backHref }: { backHref: string }) => {
  const context = useContext(UserContext);
  const queryClient = useQueryClient();
  const [, , removeCookie] = useCookies(["jwt", "email", "name", "lastChurchId"]);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [refusal, setRefusal] = useState("");
  const [done, setDone] = useState(false);

  const signedIn = !!context?.user?.firstName;
  const churchName = context?.userChurch?.church?.name || Locale.label("mobile.deleteAccount.yourChurch");
  const word = Locale.label("mobile.deleteAccount.confirmWord");
  const ready = deleteConfirmed(typed, word);

  // The login is gone: drop this device's session at once so nothing else is asked of the server with it.
  // The plain link on the done screen goes through the sign-out page, which clears the rest and starts the app afresh.
  const signOutHere = () => {
    void clearAppBadge();
    for (const c of ["jwt", "email", "name", "lastChurchId"] as const) removeCookie(c, { path: "/" });
    ApiHelper.clearPermissions();
    UserHelper.userChurches = [];
    UserHelper.currentUserChurch = null!;
    UserHelper.person = null!;
    PersonHelper.person = null!;
    void clearMobileQueryCache(queryClient).catch(() => {});
  };

  const handleDelete = async () => {
    if (!ready || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setRefusal("");
    try {
      await ApiHelper.delete("/users", "MembershipApi");
      signOutHere();
      setDone(true);
    } catch (err) {
      setRefusal(deleteRefusal(err, Locale.label("mobile.deleteAccount.failed")));
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Box data-testid="delete-account-done" sx={screenSx}>
        <PageHead title={Locale.label("mobile.deleteAccount.doneTitle")} sx={headSx} />
        <Box sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
          <Typography component="h2" role="status" sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text, m: 0 }}>{Locale.label("mobile.deleteAccount.doneHeading")}</Typography>
          <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.textSecondary }}>{Locale.label("mobile.deleteAccount.doneBody")}</Typography>
        </Box>
        {/* Plain anchor, not a client Link: the sign-out page reloads and drops every kept-alive screen. */}
        <Button variant="contained" href="/mobile/logout" data-testid="delete-account-start" sx={{ minHeight: 48 }}>{Locale.label("mobile.deleteAccount.backToStart")}</Button>
      </Box>
    );
  }

  if (!signedIn) return <SignInPrompt title={Locale.label("mobile.deleteAccount.signedOutTitle")} lede={Locale.label("mobile.deleteAccount.signedOutBody")} />;

  const name = context?.person?.name?.display || [context?.user?.firstName, context?.user?.lastName].filter(Boolean).join(" ");

  return (
    <Box data-testid="delete-account" sx={screenSx}>
      <Box>
        <BackVerb label={Locale.label("mobile.me.backToMe")} href={backHref} />
        <PageHead title={Locale.label("mobile.deleteAccount.title")} lede={dotLine([name, context?.user?.email])} sx={headSx} />
      </Box>

      <Box component="section" aria-labelledby="delete-removed" data-testid="delete-account-removed" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
        <Typography component="h2" id="delete-removed" sx={{ ...headingSx, color: tc.error }}>{Locale.label("mobile.deleteAccount.removedHeading")}</Typography>
        <Bullets items={[Locale.label("mobile.deleteAccount.removed1"), Locale.label("mobile.deleteAccount.removed2").replace("{}", churchName), Locale.label("mobile.deleteAccount.removed3")]} />
      </Box>

      <Box component="section" aria-labelledby="delete-kept" data-testid="delete-account-kept" sx={{ ...cardSx, bgcolor: tc.surfaceVariant, p: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
        <Typography component="h2" id="delete-kept" sx={{ ...headingSx, color: tc.textSecondary }}>{Locale.label("mobile.deleteAccount.keptHeading")}</Typography>
        <Bullets items={[Locale.label("mobile.deleteAccount.kept1"), Locale.label("mobile.deleteAccount.kept2"), Locale.label("mobile.deleteAccount.kept3")]} />
      </Box>

      <Typography sx={{ fontSize: 14, lineHeight: "20px", fontWeight: 500, color: tc.textSecondary }}>{Locale.label("mobile.deleteAccount.warning")}</Typography>

      {refusal && (
        <Box data-testid="delete-account-refused" role="alert" sx={{ ...cardSx, bgcolor: tc.errorBg, borderColor: tc.error, p: "12px", display: "flex", flexDirection: "column", gap: "4px" }}>
          <Typography sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.error }}>{Locale.label("mobile.deleteAccount.refusedTitle")}</Typography>
          <Typography data-testid="delete-account-refused-reason" sx={{ fontSize: 14, lineHeight: "20px", color: tc.text, overflowWrap: "anywhere" }}>{refusal}</Typography>
        </Box>
      )}

      <TextField
        label={Locale.label("mobile.deleteAccount.typeToConfirm").replace("{}", word)}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") void handleDelete(); }}
        autoComplete="off"
        helperText={!ready && typed.length > 0 ? Locale.label("mobile.deleteAccount.typeExactly").replace("{}", word) : undefined}
        slotProps={{ htmlInput: { "data-testid": "delete-account-word", autoCapitalize: "characters", spellCheck: false } }}
        fullWidth
      />

      <Box sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <Button variant="contained" color="error" disabled={!ready || busy} onClick={handleDelete} data-testid="delete-account-confirm" sx={{ minHeight: 48 }}>
          {busy ? Locale.label("mobile.deleteAccount.deleting") : Locale.label("mobile.deleteAccount.deleteButton")}
        </Button>
        <Button variant="outlined" component={Link} href={backHref} disabled={busy} data-testid="delete-account-keep" sx={{ minHeight: 48 }}>{Locale.label("mobile.deleteAccount.keepButton")}</Button>
      </Box>
    </Box>
  );
};

export default DeleteAccountPage;
