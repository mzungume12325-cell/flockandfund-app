import type { AppearanceInterface } from "@churchapps/apphelper";
import type { Metadata } from "next";

// A real page with nothing of its own for a search result. Visitors and links still reach it.
export const NOINDEX: Metadata["robots"] = { index: false, follow: true };

export class MetaHelper {
  static getMetaData = (title?: string, description?: string, ogDescription?: string, appearance?: AppearanceInterface, picture?: string | null): Metadata => {
    if (!title) title = "Flock & Fund";
    // Church pages without their own description describe themselves by title, never with B1.church product copy.
    if (!description) description = title;
    // The page's own picture (size unknown), else the church's saved one (cropped to 1200x630 when it is uploaded).
    // With neither there is no picture: never another organisation's logo on a church's link.
    const images = picture ? [{ url: picture }] : appearance?.ogImage ? [{ url: appearance.ogImage, width: 1200, height: 630 }] : undefined;
    if (!ogDescription) ogDescription = description;

    const metadata: Metadata = {
      title,
      description,
      openGraph: {
        type: "website",
        title,
        description: ogDescription,
        ...(images && { images })
      }
    };

    // The 16x16 copy is made in the admin's browser and can be missing; fall back to the 400x400.
    const favicon = appearance?.favicon_16x16 || appearance?.favicon_400x400;
    if (favicon) {
      metadata.icons = {
        icon: favicon,
        shortcut: favicon,
        apple: appearance?.favicon_400x400 || favicon
      };
    }

    return metadata;
  };
}
