import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/Card";
import { supabasePublic } from "@/utils/supabase/public";
import { QtComments } from "../QtComments";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ id: string }>;
}

async function getQt(id: string) {
  const { data } = await supabasePublic
    .from("qts")
    .select("*")
    .eq("id", id)
    .eq("is_public", true)
    .single();
  return data;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const qt = await getQt(id);

  if (!qt) {
    return { title: "묵상 글을 찾을 수 없습니다" };
  }

  const ref = [qt.book, qt.chapter].filter(Boolean).join(" ");
  const pageTitle = ref ? `${ref} - ${qt.title}` : qt.title;
  const cleanSummary = (qt.content || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);
  const description = cleanSummary
    ? `${cleanSummary}${qt.content && qt.content.length > 150 ? "..." : ""}`
    : `${pageTitle} - 남북청년연합선교회 3331 생명의 QT 묵상글입니다.`;

  return {
    title: pageTitle,
    description,
    alternates: { canonical: `/qt/${id}` },
    openGraph: {
      title: `${pageTitle} | 3331 생명의 QT`,
      description,
      url: `https://nkmission.kr/qt/${id}`,
      type: "article",
      publishedTime: qt.date || qt.created_at,
    },
    twitter: {
      card: "summary_large_image",
      title: `${pageTitle} | 3331 생명의 QT`,
      description,
    },
  };
}

export default async function QtDetailPage({ params }: PageProps) {
  const { id } = await params;
  const qt = await getQt(id);

  if (!qt) {
    notFound();
  }

  const ref = [qt.book, qt.chapter].filter(Boolean).join(" ");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: ref ? `${ref} - ${qt.title}` : qt.title,
    datePublished: qt.date || qt.created_at,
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
    mainEntityOfPage: `https://nkmission.kr/qt/${id}`,
    articleSection: "3331 생명의 QT",
    description: (qt.content || "").replace(/\s+/g, " ").trim().slice(0, 150),
  };

  return (
    <div className="flex flex-col w-full pb-24 min-h-screen bg-paper-cream/40">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="bg-paper-cream pt-20 pb-12 px-5 text-center border-b border-line-gray">
        <p className="text-sm font-bold text-pine-green tracking-wider mb-3">3331 생명의 QT</p>
        <h1 className="font-serif font-bold text-3xl sm:text-4xl text-deep-navy max-w-3xl mx-auto leading-snug break-keep">
          {qt.title}
        </h1>
        <div className="mt-4 flex items-center justify-center gap-3 text-sm text-ink-2">
          {ref && (
            <span className="px-3 py-1 bg-pine-green/10 text-pine-green font-bold rounded">
              {ref}
            </span>
          )}
          {qt.date && <span>{qt.date}</span>}
        </div>
      </section>

      <div className="mx-auto max-w-[840px] w-full px-5 mt-10">
        <div className="mb-6">
          <Link
            href="/qt"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-2 hover:text-deep-navy transition-colors"
          >
            &larr; 3331 QT 목록으로 돌아가기
          </Link>
        </div>

        <Card bg="white" className="!p-6 sm:!p-10 shadow-sm">
          <article className="text-ink text-[16px] sm:text-[17px] leading-loose whitespace-pre-wrap break-keep">
            {qt.content}
          </article>

          <div className="mt-10 pt-6 border-t border-line-gray/60">
            <QtComments qtId={qt.id} />
          </div>
        </Card>
      </div>
    </div>
  );
}
