import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EM Children · Attendance (Lab)",
    short_name: "EM Lab",
    description: "EM Children Ministry attendance, offering & notices",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ff7a00",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        // Next.js 타입은 단일 값만 허용하지만, Web App Manifest 표준은 공백 구분 "any maskable"을 허용한다.
        purpose: "any maskable" as unknown as "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable" as unknown as "any",
      },
    ],
  };
}
