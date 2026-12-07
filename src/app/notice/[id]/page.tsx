import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabasePublic } from "@/utils/supabase/public";
import { LinkPreviewCard } from "@/components/LinkPreviewCard";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ id: string }>;
}

const URL_REGEX = /(https?:\/\/[^\s<>"'()[\]{}]+|www\.[^\s<>"'()[\]{}]+)/g;

function extractUrls(text: string): string[] {
  const matches = text.match(URL_REGEX) || [];
  const cleaned = matches
    .map((m) => m.replace(/[.,;:!?]+$/, ""))
    .map((m) => (m.startsWith("http") ? m : `https://${m}`));
  return Array.from(new Set(cleaned));
}

function stripStandaloneUrlLines(text: string): string {
  return text
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return true;
      const withoutUrl = trimmed.replace(URL_REGEX, "").trim();
      return withoutUrl.length > 0;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function getNotice(id: string) {
  const { data } = await supabasePublic
    .from("notices")
    .select("*")
    .eq("id", id)
    .eq("is_public", true)
    .single();
  return data;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const notice = await getNotice(id);

  if (!notice) {
    return { title: "공지사항을 찾을 수 없습니다" };
  }

  const cleanSummary = (notice.content || "")
    .replace(URL_REGEX, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);
  const description = cleanSummary
    ? `${cleanSummary}${notice.content && notice.content.length > 150 ? "..." : ""}`
    : `${notice.title} - 남북청년연합선교회 공지사항입니다.`;

  const firstImage = notice.image_url
    ? notice.image_url.split(",").map((u: string) => u.trim()).filter(Boolean)[0]
    : undefined;

  return {
    title: notice.title,
    description,
    alternates: { canonical: `/notice/${id}` },
    openGraph: {
      title: `${notice.title} | 남북청년연합선교회`,
      description,
      url: `https://nkmission.kr/notice/${id}`,
      type: "article",
      publishedTime: notice.created_at,
      ...(firstImage ? { images: [{ url: firstImage, alt: notice.title }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${notice.title} | 남북청년연합선교회`,
      description,
      ...(firstImage ? { images: [firstImage] } : {}),
    },
  };
}

export default async function NoticeDetailPage({ params }: PageProps) {
  const { id } = await params;
  const notice = await getNotice(id);

  if (!notice) {
    notFound();
  }

  const imageUrls: string[] = notice.image_url
    ? notice.image_url.split(",").map((u: string) => u.trim()).filter(Boolean)
    : [];
  const urls = notice.content ? extractUrls(notice.content) : [];
  const displayContent = notice.content ? stripStandaloneUrlLines(notice.content) : "";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: notice.title,
    datePublished: notice.created_at,
    author: {
      "@type": "Organization",
      name: "남북청년연합선교회",
    },
    publisher: {
      "@type": "Organization",
      name: "남북청년연합선교회",
      logo: {
        "@type": "ImageObject",
        url: "https://nkmission.kr/images/logo.png",
      },
    },
    mainEntityOfPage: `https://nkmission.kr/notice/${id}`,
    articleSection: notice.category || "공지사항",
    ...(imageUrls[0] ? { image: imageUrls[0] } : {}),
  };

  return (
    <div className="flex flex-col w-full pb-24 min-h-screen bg-paper-cream">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="pt-20 pb-12 px-5 text-center">
        <div className="flex items-center justify-center gap-3 mb-4">
          <span
            className={`px-2.5 py-0.5 text-xs font-bold rounded ${
              notice.category === "공지"
                ? "bg-terracotta/10 text-terracotta"
                : "bg-deep-navy/10 text-deep-navy"
            }`}
          >
            {notice.category}
          </span>
          <span className="text-sm text-ink-2">
            {new Date(notice.created_at).toLocaleDateString("ko-KR")}
          </span>
        </div>
        <h1 className="font-serif font-bold text-3xl sm:text-4xl text-deep-navy max-w-3xl mx-auto leading-snug break-keep">
          {notice.title}
        </h1>
      </section>

      <div className="mx-auto max-w-[840px] w-full px-5 mt-4">
        <div className="mb-6">
          <Link
            href="/notice"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-2 hover:text-deep-navy transition-colors"
          >
            &larr; 공지사항 목록으로 돌아가기
          </Link>
        </div>

        <article className="bg-white rounded-xl border border-line-gray p-6 sm:p-10 shadow-sm">
          {imageUrls.length > 0 && (
            <div className="mb-6 space-y-4">
              {imageUrls.map((url, idx) => (
                <a
                  key={idx}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl overflow-hidden border border-line-gray"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`${notice.title} ${idx + 1}`}
                    className="w-full h-auto object-cover"
                  />
                </a>
              ))}
            </div>
          )}

          {displayContent && (
            <div className="text-ink-2 whitespace-pre-wrap leading-relaxed text-[16px] mb-6 break-keep">
              {displayContent}
            </div>
          )}

          {urls.length > 0 && (
            <div className="space-y-3">
              {urls.map((url) => (
                <LinkPreviewCard key={url} url={url} />
              ))}
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
