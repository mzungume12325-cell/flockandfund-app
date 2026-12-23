import { DropMalformedHash } from "@/components/DropMalformedHash";
import { EnvironmentHelper } from "@/helpers/EnvironmentHelper";
import { Roboto } from "next/font/google";

const roboto = Roboto({
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap"
});

export const metadata = {
  title: "Flock & Fund",
  description: "Church management and giving, made for His glory"
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await EnvironmentHelper.initServerSide();

  return (
    // The member app sets data-mobile-theme on <html> before React loads (dark mode without a white flash).
    <html lang="en" className={roboto.className} suppressHydrationWarning>
      <body>
        <DropMalformedHash />
        {children}
      </body>
    </html>
  );
}
