"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Button } from "@/components/Button";
import { createClient } from "@/utils/supabase/client";
import { LinkPreviewCard } from "@/components/LinkPreviewCard";
import { Pagination } from "@/components/Pagination";

const URL_REGEX = /(https?:\/\/[^\s<>"'()[\]{}]+|www\.[^\s<>"'()[\]{}]+)/g;

const extractUrls = (text: string): string[] => {
  const matches = text.match(URL_REGEX) || [];
  const cleaned = matches
    .map((m) => m.replace(/[.,;:!?]+$/, ""))
    .map((m) => (m.startsWith("http") ? m : `https://${m}`));
  return Array.from(new Set(cleaned));
};

const stripStandaloneUrlLines = (text: string): string => {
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
};

const renderContentWithLinks = (text: string) => {
  const parts = text.split(URL_REGEX);

  return parts.map((part, index) => {
    if (/^(https?:\/\/|www\.)/.test(part)) {
      const trimmed = part.replace(/[.,;:!?]+$/, "");
      const trailing = part.slice(trimmed.length);
      const href = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;

      return (
        <span key={index}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-terracotta underline underline-offset-2 hover:text-deep-navy break-all transition-colors"
          >
            {trimmed}
          </a>
          {trailing}
        </span>
      );
    }
    return part;
  });
};

export default function NoticePage() {
  const supabase = createClient();
  
  // 상태 관리
  const [notices, setNotices] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("전체");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isLoading, setIsLoading] = useState(true);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number; title: string } | null>(null);
  const [selectedDayModal, setSelectedDayModal] = useState<{ label: string; items: any[] } | null>(null);

  // 일정 팝업 ESC 키 닫기 제어
  useEffect(() => {
    if (!selectedDayModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedDayModal(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedDayModal]);

  // 이미지 확대 모달 키보드(ESC, 좌/우 화살표) 및 스크롤 제어
  useEffect(() => {
    if (!lightbox) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightbox(null);
      } else if (e.key === "ArrowLeft" && lightbox.images.length > 1) {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null
        );
      } else if (e.key === "ArrowRight" && lightbox.images.length > 1) {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightbox]);

  // 데이터 불러오기
  useEffect(() => {
    const fetchNotices = async () => {
      setIsLoading(true);
      let query = supabase.from("notices").select("*").eq("is_public", true).order("created_at", { ascending: false });
      if (activeTab !== "전체") {
        query = query.eq("category", activeTab);
      }
      const { data } = await query;
      if (data) setNotices(data);
      setIsLoading(false);
    };

    const fetchSchedules = async () => {
      // 캘린더에 표시하기 위해 전체 일정을 가져오거나 현재 달만 가져올 수 있음 (여기선 단순화를 위해 전체 호출)
      const { data } = await supabase.from("schedules").select("*").eq("is_public", true).order("date", { ascending: true });
      if (data) setSchedules(data);
    };

    fetchNotices();
    fetchSchedules();
  }, [activeTab, supabase]);

  // 페이지네이션 계산
  const totalPages = Math.ceil(notices.length / ITEMS_PER_PAGE);
  const paginatedNotices = notices.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  // 캘린더 로직
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const handleLike = async (id: string) => {
    await supabase.rpc("increment_notice_like", { row_id: id });
    setNotices((prev) => prev.map((notice) => notice.id === id ? { ...notice, likes: (notice.likes || 0) + 1 } : notice));
  };

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const emptyDays = Array.from({ length: firstDayOfMonth }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // 현재 달의 일정 필터링 (단일 일정 + 해당 월과 하루라도 겹치는 기간 일정 포함)
  const monthStartStr = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const monthEndStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  const currentMonthSchedules = schedules.filter((s) => {
    const endDate = s.end_date || s.date;
    return s.date <= monthEndStr && endDate >= monthStartStr;
  });

  const formatScheduleDate = (start: string, end?: string | null) => {
    const [, smStr, sdStr] = start.split("-");
    const sm = Number(smStr);
    const sd = Number(sdStr);

    if (end && end > start) {
      const [, emStr, edStr] = end.split("-");
      const em = Number(emStr);
      const ed = Number(edStr);
      return `${sm}/${sd}~${em}/${ed}`;
    }
    return `${sm}/${sd}`;
  };

  return (
    <div className="flex flex-col w-full pb-24 min-h-screen bg-paper-cream">
      <section className="pt-24 pb-16 px-5 text-center">
        <h1 className="font-serif font-bold text-4xl sm:text-5xl text-deep-navy mb-6">공지사항</h1>
        <p className="text-ink-2 text-lg max-w-2xl mx-auto leading-relaxed">
          남북청년연합선교회의 새로운 소식과 주요 일정을 확인하세요.
        </p>
      </section>

      <div className="mx-auto max-w-[1200px] w-full px-5 mt-8 flex flex-col lg:flex-row gap-12 lg:gap-16 items-start">
        
        {/* 좌측: 게시판 (모바일 상단) */}
        <div className="flex-[1.15] w-full bg-white rounded-xl border border-line-gray overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between border-b border-line-gray bg-warm-sand/30 pr-4">
            <div className="flex">
              {['전체', '공지', '행사'].map((tab) => (
                <button 
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    setCurrentPage(1);
                  }}
                  className={`px-6 py-4 font-bold text-[15px] transition-colors ${activeTab === tab ? 'text-deep-navy border-b-2 border-deep-navy' : 'text-ink-2 hover:text-deep-navy'}`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <Link href="/admin/notice/write">
              <Button variant="primary" className="!py-1.5 !px-4 !text-sm">관리자 글쓰기</Button>
            </Link>
          </div>
          <div className="divide-y divide-line-gray min-h-[300px]">
            {isLoading ? (
              <div className="py-20 text-center">
                <div className="w-10 h-10 border-4 border-deep-navy border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-ink-2 font-medium">불러오는 중입니다...</p>
              </div>
            ) : paginatedNotices.length > 0 ? (
              paginatedNotices.map((item) => {
                const urls = item.content ? extractUrls(item.content) : [];
                const displayContent = item.content ? stripStandaloneUrlLines(item.content) : "";
                return (
                <article key={item.id} className="p-6 sm:p-7 transition-colors">
                  <div className="flex items-center gap-3 mb-3">
                    <span className={`px-2 py-0.5 text-[12px] font-bold rounded ${item.category === '공지' ? 'bg-terracotta/10 text-terracotta' : 'bg-deep-navy/10 text-deep-navy'}`}>
                      {item.category}
                    </span>
                    <span className="text-[13px] text-ink-2">{new Date(item.created_at).toLocaleDateString()}</span>
                  </div>
                  
                  <h3 className="font-bold text-deep-navy text-xl sm:text-[22px] leading-snug mb-4">
                    <Link href={`/notice/${item.id}`} className="hover:text-terracotta transition-colors">
                      {item.title}
                    </Link>
                  </h3>
                  
                  {item.image_url && (() => {
                    const imageUrls = item.image_url.split(',').map((u: string) => u.trim()).filter(Boolean);
                    return (
                      <div className="mb-5 space-y-4">
                        {imageUrls.map((url: string, idx: number) => (
                          <div
                            key={idx}
                            onClick={() => setLightbox({ images: imageUrls, index: idx, title: item.title })}
                            className="relative group/img rounded-xl overflow-hidden border border-line-gray cursor-zoom-in"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={`${item.title} ${idx + 1}`}
                              className="w-full h-auto object-cover group-hover/img:scale-[1.01] transition-transform duration-300"
                            />
                            <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-medium opacity-80 group-hover/img:opacity-100 transition-opacity backdrop-blur-xs">
                              🔍 크게 보기
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {displayContent && (
                    <p className="text-ink-2 whitespace-pre-wrap leading-relaxed text-[15px] sm:text-base mb-5">
                      {renderContentWithLinks(displayContent)}
                    </p>
                  )}

                  {urls.length > 0 && (
                    <div className="mb-5 space-y-3">
                      {urls.map((url) => (
                        <LinkPreviewCard key={url} url={url} />
                      ))}
                    </div>
                  )}

                  <div className="mt-4 pt-4 border-t border-line-gray/50 flex items-center text-[13px] text-ink-2 font-bold">
                    <button
                      type="button"
                      onClick={() => handleLike(item.id)}
                      className="flex items-center gap-1.5 hover:text-terracotta transition-colors cursor-pointer"
                    >
                      <span>❤️</span> {item.likes || 0}
                    </button>
                  </div>
                </article>
                );
              })
            ) : (
              <div className="p-12 text-center text-ink-2">등록된 게시글이 없습니다.</div>
            )}
          </div>
          {!isLoading && totalPages > 1 && (
            <div className="border-t border-line-gray px-4 py-2">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
              />
            </div>
          )}
        </div>

        {/* 우측: 캘린더 (모바일 하단, 데스크탑 스크롤 시 상단 고정 따라다님) */}
        <div className="flex-1 w-full bg-white rounded-xl border border-line-gray p-5 sm:p-6 shadow-sm lg:sticky lg:top-24">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif font-bold text-2xl text-deep-navy">주요 일정</h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={prevMonth} className="text-ink-2 hover:text-deep-navy font-bold px-2 py-1 rounded hover:bg-paper-cream transition-colors cursor-pointer">&larr;</button>
              <span className="font-bold text-[15px] text-ink min-w-[92px] text-center">{year}년 {month + 1}월</span>
              <button type="button" onClick={nextMonth} className="text-ink-2 hover:text-deep-navy font-bold px-2 py-1 rounded hover:bg-paper-cream transition-colors cursor-pointer">&rarr;</button>
            </div>
          </div>
          
          <div className="grid grid-cols-7 gap-1 text-center text-xs sm:text-sm mb-1">
            <span className="text-terracotta font-bold py-1.5">일</span>
            <span className="font-bold py-1.5 text-ink-2">월</span>
            <span className="font-bold py-1.5 text-ink-2">화</span>
            <span className="font-bold py-1.5 text-ink-2">수</span>
            <span className="font-bold py-1.5 text-ink-2">목</span>
            <span className="font-bold py-1.5 text-ink-2">금</span>
            <span className="font-bold py-1.5 text-ink-2">토</span>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {emptyDays.map((_, i) => (
              <div key={`empty-${i}`} className="h-11 sm:h-12"></div>
            ))}
            {days.map((day) => {
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const daySchedules = schedules.filter((s) => {
                const endDate = s.end_date || s.date;
                return dateStr >= s.date && dateStr <= endDate;
              });
              const hasRegular = daySchedules.some(s => s.category === '정기모임');
              const hasEvent = daySchedules.some(s => s.category === '행사');
              const dayOfWeek = new Date(year, month, day).getDay();
              const isSunday = dayOfWeek === 0;
              const weekdayNames = ["일", "월", "화", "수", "목", "금", "토"];
              const dayLabel = `${year}년 ${month + 1}월 ${day}일 (${weekdayNames[dayOfWeek]})`;

              return (
                <button
                  type="button"
                  key={day}
                  onClick={() => setSelectedDayModal({ label: dayLabel, items: daySchedules })}
                  title={daySchedules.map(s => s.title).join(', ') || undefined}
                  className={`h-11 sm:h-12 flex flex-col items-center justify-center border rounded transition-colors cursor-pointer relative ${
                    daySchedules.length > 0
                      ? "border-deep-navy/20 bg-paper-cream/50 hover:bg-warm-sand/60"
                      : "border-line-gray/20 hover:bg-paper-cream/40"
                  }`}
                >
                  <span className={`leading-none ${isSunday ? "text-terracotta font-bold" : daySchedules.length > 0 ? "text-deep-navy font-semibold" : "text-ink-2"}`}>{day}</span>
                  <div className="flex gap-1 mt-1.5 h-1.5">
                    {hasEvent && <span className="w-1.5 h-1.5 rounded-full bg-deep-navy"></span>}
                    {hasRegular && <span className="w-1.5 h-1.5 rounded-full bg-terracotta"></span>}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-[12px] text-ink-2/80 text-right">
            날짜를 클릭하면 상세 일정을 확인할 수 있습니다.
          </p>

          <div className="mt-4 pt-4 border-t border-line-gray">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-[15px] text-ink">이번 달 일정</h3>
              <Link href="/admin/schedule/write" className="text-xs font-bold text-terracotta hover:underline">일정 추가</Link>
            </div>
            
            {currentMonthSchedules.length > 0 ? (
              <ul className="space-y-2.5 text-[14px]">
                {currentMonthSchedules.map((s) => (
                  <li key={s.id} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                    <div className="flex items-center gap-2 min-w-[105px] shrink-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${s.category === '정기모임' ? 'bg-terracotta' : 'bg-deep-navy'}`}></span>
                      <span className="font-bold text-ink-2 whitespace-nowrap">
                        {formatScheduleDate(s.date, s.end_date)}
                        {s.time && ` (${s.time})`}
                      </span>
                    </div>
                    <span className="text-ink">{s.title}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-2 text-center py-3">예정된 일정이 없습니다.</p>
            )}
          </div>
        </div>
      </div>

      {/* 날짜별 일정 상세 팝업 모달 */}
      {selectedDayModal && (
        <div
          onClick={() => setSelectedDayModal(null)}
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-line-gray shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 bg-paper-cream border-b border-line-gray">
              <h3 className="font-serif font-bold text-lg text-deep-navy">
                📅 {selectedDayModal.label}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedDayModal(null)}
                aria-label="닫기"
                className="w-8 h-8 rounded-full hover:bg-line-gray/40 text-ink-2 hover:text-deep-navy flex items-center justify-center transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6">
              {selectedDayModal.items.length > 0 ? (
                <ul className="space-y-3">
                  {selectedDayModal.items.map((s) => (
                    <li
                      key={s.id}
                      className="p-4 rounded-xl bg-paper-cream/50 border border-line-gray/70 space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 text-xs font-bold rounded ${
                            s.category === "정기모임"
                              ? "bg-terracotta/10 text-terracotta"
                              : "bg-deep-navy/10 text-deep-navy"
                          }`}
                        >
                          {s.category}
                        </span>
                        <span className="text-xs font-semibold text-ink-2">
                          {formatScheduleDate(s.date, s.end_date)}
                          {s.time && ` · ${s.time}`}
                        </span>
                      </div>
                      <p className="font-bold text-base text-ink">{s.title}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-center text-ink-2 py-6 text-sm">
                  선택하신 날짜에는 예정된 일정이 없습니다.
                </p>
              )}
            </div>

            <div className="px-6 py-3.5 bg-paper-cream/40 border-t border-line-gray flex justify-end">
              <Button
                type="button"
                variant="secondary"
                className="!py-2 !px-5 !text-sm"
                onClick={() => setSelectedDayModal(null)}
              >
                닫기
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 이미지 크게 보기 모달 (라이트박스) */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
        >
          {/* 닫기 버튼 */}
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="닫기"
            className="absolute top-4 right-4 sm:top-6 sm:right-6 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white text-2xl flex items-center justify-center transition-colors cursor-pointer z-10"
          >
            ✕
          </button>

          {/* 이전 사진 버튼 */}
          {lightbox.images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightbox((prev) =>
                  prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null
                );
              }}
              aria-label="이전 사진"
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/25 text-white text-2xl flex items-center justify-center transition-colors cursor-pointer z-10"
            >
              ‹
            </button>
          )}

          {/* 확대 이미지 */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex flex-col items-center max-w-[92vw] max-h-[88vh]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.images[lightbox.index]}
              alt={`${lightbox.title} ${lightbox.index + 1}`}
              className="max-w-[92vw] max-h-[80vh] w-auto h-auto object-contain rounded-lg shadow-2xl select-none"
            />
            <div className="mt-3 flex items-center gap-4 text-white/90 text-sm">
              {lightbox.images.length > 1 && (
                <span className="px-3 py-1 rounded-full bg-white/15 font-medium">
                  {lightbox.index + 1} / {lightbox.images.length}
                </span>
              )}
              <a
                href={lightbox.images[lightbox.index]}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 text-white/80 hover:text-white transition-colors"
              >
                원본 새 창으로 열기 ↗
              </a>
            </div>
          </div>

          {/* 다음 사진 버튼 */}
          {lightbox.images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightbox((prev) =>
                  prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
                );
              }}
              aria-label="다음 사진"
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/25 text-white text-2xl flex items-center justify-center transition-colors cursor-pointer z-10"
            >
              ›
            </button>
          )}
        </div>
      )}
    </div>
  );
}
