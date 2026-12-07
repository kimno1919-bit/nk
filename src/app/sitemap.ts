import { MetadataRoute } from "next";
import { supabasePublic } from "@/utils/supabase/public";

export const revalidate = 3600; // 1시간마다 동적 사이트맵 갱신

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://nkmission.kr";

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/history`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/ministry`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/qt`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/album`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/notice`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/support`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.7,
    },
  ];

  const dynamicRoutes: MetadataRoute.Sitemap = [];

  try {
    // 1. 공개된 공지사항 글 URL 수집
    const { data: notices } = await supabasePublic
      .from("notices")
      .select("id, created_at")
      .eq("is_public", true)
      .order("created_at", { ascending: false });

    if (notices) {
      for (const notice of notices) {
        dynamicRoutes.push({
          url: `${baseUrl}/notice/${notice.id}`,
          lastModified: notice.created_at ? new Date(notice.created_at) : new Date(),
          changeFrequency: "monthly",
          priority: 0.7,
        });
      }
    }

    // 2. 공개된 3331 QT 글 URL 전체 수집 (1000개 단위 페이지네이션)
    let from = 0;
    const limit = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data: qts, error } = await supabasePublic
        .from("qts")
        .select("id, date, created_at")
        .eq("is_public", true)
        .order("date", { ascending: false })
        .range(from, from + limit - 1);

      if (error || !qts || qts.length === 0) {
        hasMore = false;
      } else {
        for (const qt of qts) {
          const modDate = qt.date || qt.created_at;
          dynamicRoutes.push({
            url: `${baseUrl}/qt/${qt.id}`,
            lastModified: modDate ? new Date(modDate) : new Date(),
            changeFrequency: "monthly",
            priority: 0.7,
          });
        }
        from += limit;
        if (qts.length < limit) hasMore = false;
      }
    }
  } catch {
    // DB 조회 실패 시에도 정적 사이트맵은 안전하게 반환
  }

  return [...staticRoutes, ...dynamicRoutes];
}
