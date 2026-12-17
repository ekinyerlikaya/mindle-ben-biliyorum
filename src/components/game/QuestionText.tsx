import { useLayoutEffect, useRef, useState } from 'react';
import type { Question } from '../../types/question';

const MAX_QUESTION_FONT_PX = 30;
const MIN_QUESTION_FONT_PX = 21;
const SHORT_VIEWPORT_HEIGHT_PX = 700;
const VERY_SHORT_VIEWPORT_HEIGHT_PX = 600;
const VERY_SHORT_MAX_QUESTION_FONT_PX = 21;
const VERY_SHORT_MIN_QUESTION_FONT_PX = 16;
const QUESTION_VERTICAL_PADDING_PX = 8;
const VERY_SHORT_QUESTION_VERTICAL_PADDING_PX = 6;

/** Panel ile şıklar arasında kalan alanı doldurur; yazıyı o alana sığan en büyük boyutta gösterir. */
export function QuestionText({ question }: { question: Question }) {
  const [questionFontPx, setQuestionFontPx] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerHeight < SHORT_VIEWPORT_HEIGHT_PX
      ? MIN_QUESTION_FONT_PX
      : MAX_QUESTION_FONT_PX,
  );
  const [questionPaddingY, setQuestionPaddingY] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerHeight < VERY_SHORT_VIEWPORT_HEIGHT_PX
      ? VERY_SHORT_QUESTION_VERTICAL_PADDING_PX
      : QUESTION_VERTICAL_PADDING_PX,
  );
  const questionBoxRef = useRef<HTMLDivElement | null>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement | null>(null);

  // Soru boyutu: yalnızca soru değiştiğinde veya ekran boyutu değiştiğinde hesaplanır (durum değişince değişmez)
  useLayoutEffect(() => {
    const fitQuestionText = () => {
      const box = questionBoxRef.current;
      const heading = questionHeadingRef.current;
      if (!box || !heading) {
        return;
      }

      const vh = window.innerHeight;
      const isVeryShort = vh < VERY_SHORT_VIEWPORT_HEIGHT_PX;
      const padY = isVeryShort
        ? VERY_SHORT_QUESTION_VERTICAL_PADDING_PX
        : QUESTION_VERTICAL_PADDING_PX;

      box.style.paddingTop = `${padY}px`;
      box.style.paddingBottom = `${padY}px`;
      setQuestionPaddingY(padY);

      if (!isVeryShort && vh < SHORT_VIEWPORT_HEIGHT_PX) {
        heading.style.fontSize = `${MIN_QUESTION_FONT_PX}px`;
        setQuestionFontPx(MIN_QUESTION_FONT_PX);
        return;
      }

      const maxFont = isVeryShort
        ? VERY_SHORT_MAX_QUESTION_FONT_PX
        : MAX_QUESTION_FONT_PX;
      const minFont = isVeryShort
        ? VERY_SHORT_MIN_QUESTION_FONT_PX
        : MIN_QUESTION_FONT_PX;

      const maxHeight = Math.max(0, box.clientHeight - padY * 2);
      const maxWidth = box.clientWidth;

      let chosen = minFont;
      for (let size = maxFont; size >= minFont; size -= 1) {
        heading.style.fontSize = `${size}px`;
        if (
          heading.scrollHeight <= maxHeight + 0.5 &&
          heading.scrollWidth <= maxWidth + 0.5
        ) {
          chosen = size;
          break;
        }
      }

      heading.style.fontSize = `${chosen}px`;
      setQuestionFontPx(chosen);
    };

    fitQuestionText();

    let active = true;
    document.fonts?.ready.then(() => {
      if (active) {
        fitQuestionText();
      }
    });

    window.addEventListener('resize', fitQuestionText);
    return () => {
      active = false;
      window.removeEventListener('resize', fitQuestionText);
    };
  }, [question.id, question.text]);

  return (
    <div
      ref={questionBoxRef}
      className="flex min-h-0 flex-1 items-center"
      style={{
        paddingTop: `${questionPaddingY}px`,
        paddingBottom: `${questionPaddingY}px`,
      }}
    >
      <h1
        ref={questionHeadingRef}
        className="w-full text-left leading-[1.2] font-extrabold"
        style={{ fontSize: `${questionFontPx}px` }}
      >
        {question.text}
      </h1>
    </div>
  );
}
