import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "공지사항 및 일정",
  description: "남북청년연합선교회의 새로운 소식, 행사 안내 및 월별 주요 일정을 확인하세요.",
  alternates: { canonical: "/notice" },
  openGraph: {
    title: "공지사항 및 일정 | 남북청년연합선교회",
    description: "남북청년연합선교회의 새로운 소식, 행사 안내 및 월별 주요 일정을 확인하세요.",
    url: "https://nkmission.kr/notice",
  },
};

export default function NoticeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
