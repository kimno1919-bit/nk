import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "후원 안내",
  description: "남북청년연합선교회의 통일선교와 청년 사역에 기도와 후원으로 동역해 주세요.",
  alternates: { canonical: "/support" },
  openGraph: {
    title: "후원 안내 | 남북청년연합선교회",
    description: "남북청년연합선교회의 통일선교와 청년 사역에 기도와 후원으로 동역해 주세요.",
    url: "https://nkmission.kr/support",
  },
};

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
