import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "앨범",
  description: "남북청년연합선교회의 따뜻한 나눔과 사역, 교제의 순간을 사진과 영상으로 만나보세요.",
  alternates: { canonical: "/album" },
  openGraph: {
    title: "앨범 | 남북청년연합선교회",
    description: "남북청년연합선교회의 따뜻한 나눔과 사역, 교제의 순간을 사진과 영상으로 만나보세요.",
    url: "https://nkmission.kr/album",
  },
};

export default function AlbumLayout({ children }: { children: React.ReactNode }) {
  return children;
}
