"use client";

// Flock & Fund: one person from the member Directory, in the same cards as the directory itself (Figma directory 55:444,
// list row 52:13). What is shown is what the server hands back: it already leaves out what this person keeps private.
// Which of Message, Call, Text and Email are offered: reachWays in helpers/memberMe.ts.
import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Box, Button, Skeleton, Typography } from "@mui/material";
import { ApiHelper, Locale, UserHelper } from "@churchapps/apphelper";
import { useQuery } from "@tanstack/react-query";
import type { ContactInfoInterface, PersonInterface } from "@churchapps/helpers";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { mobileTheme } from "../mobileTheme";
import { PageHead, QuietEmpty, SignInPrompt, personPhoto } from "../kit";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { ListCard, ListRow, ListSection, RoundAvatar, cardSx, headSx, screenSx } from "../ListCard";
import { getInitials } from "../util";
import { reachWays } from "../../helpers/memberMe";

interface Props {
  id: string;
  config: ConfigurationInterface;
}

interface HouseholdMember extends PersonInterface {
  householdRole?: string;
}

interface PersonWithPrivacy extends PersonInterface {
  optedOut?: boolean;
  allowDirectMessages?: boolean;
}

export const CommunityDetail = ({ id, config: _config }: Props) => {
  const tc = mobileTheme.colors;
  const router = useRouter();
  // The directory is for signed-in members: the server refuses a visitor, which used to show "Something went wrong".
  const signedIn = ApiHelper.isAuthenticated;

  const { data: personData, isLoading: personLoading, isError: personFailed, refetch: refetchPerson } = useQuery<PersonWithPrivacy | null>({
    queryKey: ["community-person", id],
    queryFn: async () => {
      try {
        const data = await ApiHelper.get(`/people/${id}`, "MembershipApi");
        return data || null;
      } catch (e) {
        // A person who is not there is "not found"; anything else (no signal, server trouble) is a load error with Try again.
        if (/not found/i.test(String((e as Error)?.message || ""))) return null;
        throw e;
      }
    },
    enabled: !!id && signedIn
  });

  const householdId = personData?.householdId;
  const { data: household = null } = useQuery<HouseholdMember[]>({
    queryKey: ["community-household", householdId],
    queryFn: async () => {
      const hh = await ApiHelper.get(`/people/household/${householdId}`, "MembershipApi");
      return Array.isArray(hh) ? hh : [];
    },
    enabled: !!householdId,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000
  });

  const person: PersonWithPrivacy | null | undefined = personLoading ? undefined : (personData ?? null);

  const currentPersonId = UserHelper.person?.id;
  const isOwnProfile = !!currentPersonId && currentPersonId === person?.id;

  const contact: ContactInfoInterface = person?.contactInfo || {};
  const phone: string = contact.mobilePhone || "";
  const homePhone: string = contact.homePhone || "";
  const email: string = contact.email || "";
  const primaryPhone = phone || homePhone;
  const addressLine1 = contact.address1 || "";
  const addressLine2 = contact.address2 || "";
  const city = contact.city || "";
  const state = contact.state || "";
  const zip = contact.zip || "";
  const hasAddress = !!(addressLine1 || city || state || zip);

  const mapsHref = addressLine1
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${addressLine1}, ${city || ""} ${state || ""} ${zip || ""}`.replace(/\s+/g, " ").trim())}`
    : "";

  if (!signedIn) return <SignInPrompt title={Locale.label("mobile.screens.signInToView").replace("{}", Locale.label("mobile.screenTitles.directory").toLowerCase())} lede="" />;

  if (person === undefined) {
    return (
      <Box data-testid="person-loading" sx={screenSx}>
        <Box sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Skeleton variant="circular" width={64} height={64} sx={{ flex: "none" }} />
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="text" width="50%" height={28} />
            <Skeleton variant="text" width="30%" height={18} />
          </Box>
        </Box>
      </Box>
    );
  }

  if (person === null && personFailed) {
    return (
      <Box data-testid="person-load-error" sx={screenSx}>
        <PageHead title={Locale.label("mobile.screenTitles.directory")} sx={headSx} />
        <Box sx={{ ...cardSx, p: "16px" }}><LoadErrorAlert onRetry={() => refetchPerson()} /></Box>
      </Box>
    );
  }

  if (person === null) {
    return (
      <Box data-testid="person-not-found" sx={screenSx}>
        <PageHead title={Locale.label("mobile.community.notFoundTitle")} lede={Locale.label("mobile.community.notFoundBody")} sx={headSx}>
          <Button variant="outlined" onClick={() => router.push("/mobile/community")}>{Locale.label("mobile.community.backToDirectory")}</Button>
        </PageHead>
      </Box>
    );
  }

  const name = person.name?.display || Locale.label("mobile.components.unknown");
  const isPrivate = !!person.optedOut;
  const ways = reachWays(person, isOwnProfile);
  const hasWays = ways.message || !!ways.call || !!ways.text || !!ways.email;
  const others = (household || []).filter((h) => h.id !== person.id);
  const addressText = [[addressLine1, addressLine2].filter(Boolean).join(", "), [city, state, zip].filter(Boolean).join(", ")].filter(Boolean).join(", ");
  const hasContact = !!(email || primaryPhone || hasAddress);
  const actionSx = { flex: "1 1 0", minWidth: 96, minHeight: 48, fontSize: 15, fontWeight: 600 } as const;

  return (
    <Box data-testid="person-screen" sx={screenSx}>
      <Box sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <RoundAvatar src={personPhoto(person)} initials={getInitials(person)} size={64} />
        <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
          <Typography component="h1" sx={{ fontSize: 20, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.2px", color: tc.text, overflowWrap: "anywhere" }}>{name}</Typography>
          <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>
            {person.membershipStatus || Locale.label("mobile.details.churchMember")}
          </Typography>
        </Box>
      </Box>

      {!isPrivate && (hasWays || isOwnProfile) && (
        <Box data-testid="person-actions" sx={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {ways.message && (
            <Button variant="contained" component={Link} href={`/mobile/messages/${person.id}`} data-testid="person-message" aria-label={Locale.label("mobile.details.sendMessage")} sx={actionSx}>
              {Locale.label("mobile.details.message")}
            </Button>
          )}
          {ways.call && <Button variant="outlined" href={ways.call} data-testid="person-call" sx={actionSx}>{Locale.label("mobile.details.call")}</Button>}
          {ways.text && <Button variant="outlined" href={ways.text} data-testid="person-text" aria-label={Locale.label("mobile.details.sendText")} sx={actionSx}>{Locale.label("mobile.details.text")}</Button>}
          {ways.email && <Button variant="outlined" href={ways.email} data-testid="person-email" sx={actionSx}>{Locale.label("mobile.details.email")}</Button>}
          {isOwnProfile && <Button variant="outlined" component={Link} href="/mobile/profileEdit" data-testid="person-edit" sx={{ ...actionSx, flex: "0 1 auto" }}>{Locale.label("mobile.details.editProfile")}</Button>}
        </Box>
      )}

      {(isPrivate || (!hasContact && others.length === 0)) && (
        <Box data-testid="person-no-contact" sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label("mobile.community.noContact")}</QuietEmpty></Box>
      )}

      {!isPrivate && hasContact && (
        <ListSection title={Locale.label("mobile.community.contact")} testId="person-contact">
          <ListCard>
            {email && <ListRow href={`mailto:${email}`} plainLink data-testid="person-contact-email" label={email} line={Locale.label("mobile.details.email")} />}
            {primaryPhone && <ListRow data-testid="person-contact-phone" label={primaryPhone} line={Locale.label(phone ? "mobile.community.mobilePhone" : "mobile.community.homePhone")} />}
            {hasAddress && (
              <ListRow
                href={mapsHref || undefined}
                plainLink
                {...(mapsHref ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                data-testid="person-contact-address"
                label={addressText}
                line={Locale.label("mobile.details.address")}
              />
            )}
          </ListCard>
        </ListSection>
      )}

      {!isPrivate && others.length > 0 && (
        <ListSection title={Locale.label("mobile.community.household")} testId="person-household">
          <ListCard>
            {others.map((h) => (
              <ListRow
                key={h.id}
                href={`/mobile/community/${h.id}`}
                data-testid="person-household-row"
                leading={<RoundAvatar src={personPhoto(h)} initials={getInitials(h)} />}
                label={h.name?.display || Locale.label("mobile.components.unknown")}
                line={h.householdRole || Locale.label("mobile.details.householdMember")}
                chevron
              />
            ))}
          </ListCard>
        </ListSection>
      )}
    </Box>
  );
};

export default CommunityDetail;
