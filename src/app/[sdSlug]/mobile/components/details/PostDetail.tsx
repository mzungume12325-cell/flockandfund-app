"use client";

import React from "react";
import { Box, Skeleton } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import type { PostInterface } from "@/helpers/interfaces";
import { PageHead, Plate, PlateSection, QuietEmpty } from "../kit";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { PostBody, postMeta } from "../NewsCard";

interface Props {
  id: string;
  config: ConfigurationInterface;
}

// One blog post opened from Home or All news, by slug.
export const PostDetail = ({ id, config }: Props) => {
  const churchId = config?.church?.id;
  const { data: post = null, isLoading, isError, refetch } = useQuery<PostInterface | null>({
    queryKey: ["news-post", churchId, id],
    queryFn: async () => {
      try {
        const data = await ApiHelper.getAnonymous(`/posts/public/${churchId}/slug/${encodeURIComponent(id)}`, "ContentApi");
        return data?.id ? data : null;
      } catch (e) {
        // Only a missing post is "not found"; no signal or server trouble gets Try again.
        if (/not found/i.test(String((e as Error)?.message || ""))) return null;
        throw e;
      }
    },
    enabled: !!churchId && !!id,
    staleTime: 5 * 60 * 1000
  });

  return (
    <Box sx={{ pb: "24px" }}>
      <PageHead title={post?.title || (isLoading ? " " : isError ? Locale.label("mobile.dashboard.news") : Locale.label("mobile.news.notFound"))} lede={post ? postMeta(post) : undefined} />
      <Plate>
        <PlateSection>
          {isLoading && <Skeleton variant="rectangular" sx={{ width: "100%", aspectRatio: "16 / 9", height: "auto", borderRadius: "8px" }} />}
          {!isLoading && isError && <LoadErrorAlert onRetry={() => refetch()} />}
          {!isLoading && !isError && !post && <QuietEmpty>{Locale.label("mobile.news.notFound")}</QuietEmpty>}
          {post && <PostBody post={post} byline={false} />}
        </PlateSection>
      </Plate>
    </Box>
  );
};
