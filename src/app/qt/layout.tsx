import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "3331 생명의 QT",
  description: "하루 10구절씩 말씀으로 삶의 기준을 세우는 남북청년연합선교회 3331 생명의 QT 묵상 아카이브입니다.",
  alternates: { canonical: "/qt" },
  openGraph: {
    title: "3331 생명의 QT | 남북청년연합선교회",
    description: "하루 10구절씩 말씀으로 삶의 기준을 세우는 남북청년연합선교회 3331 생명의 QT 묵상 아카이브입니다.",
    url: "https://nkmission.kr/qt",
  },
};

export default function QtLayout({ children }: { children: React.ReactNode }) {
  return children;
}
