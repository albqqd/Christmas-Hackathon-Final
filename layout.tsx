import type { Metadata } from "next";
import "./globals.css";
import "./themes.css";
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1320",
};
export const metadata: Metadata = {
  title: "Дом Санты — тайный обмен подарками",
  description:
    "Создайте группу Тайного Санты, составьте список желаний и проведите анонимную жеребьёвку.",
  icons: { icon: "/pixels/gift.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" data-theme="velvet" suppressHydrationWarning>
      <head>
        {/* Design variant: ?theme=velvet | night | tree, remembered on this device. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=new URLSearchParams(location.search).get("theme");if(t)localStorage.setItem("theme",t);t=localStorage.getItem("theme");if(["velvet","night","tree"].indexOf(t)>-1)document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
