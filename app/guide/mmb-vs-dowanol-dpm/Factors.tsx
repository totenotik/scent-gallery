"use client";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

function Diffuser({ flow }: { flow: boolean }) {
  return (
    <div className="factorDrawing" aria-hidden="true">
      <svg
        className="reeds"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path stroke="#b27143" d="M50 100V5 M46 100L30 10 M54 100L70 10" />
        {flow ? (
          <path
            stroke="#8456a1"
            d="M22 84L10 28l-6 10m6-10 10 7 M78 84l12-56-10 7m10-7 6 10"
          />
        ) : (
          <path
            stroke="#b25131"
            d="M15 66q10-8 0-16t0-16M85 66q-10-8 0-16t0-16 M40 29q7-6 0-12t0-12M60 29q-7-6 0-12t0-12"
          />
        )}
      </svg>
      <svg
        className="flask"
        viewBox="0 0 100 74"
        fill="none"
        strokeWidth="2"
        strokeLinejoin="round"
      >
        <ellipse cx="50" cy="67" rx="39" ry="5" fill="#d5acc0" opacity=".35" />
        <path
          d="M20 38Q35 33 50 38T80 38V59Q80 66 72 66H28Q20 66 20 59Z"
          fill="#efc495"
        />
        <path stroke="#b27143" d="M46 0L60 60M50 0V60M54 0L40 60" />
        <path
          stroke="#8456a1"
          d="M38 5V17C38 22 20 22 20 35V59Q20 67 29 67H71Q80 67 80 59V35C80 22 62 22 62 17V5Z"
        />
        <rect
          x="35"
          y="1"
          width="30"
          height="6"
          rx="3"
          stroke="#8456a1"
          fill="#f3e8f7"
        />
      </svg>
    </div>
  );
}

export function Factors() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  function go(i: number) {
    const node = track.current;
    if (node) node.scrollTo({ left: i * node.clientWidth });
  }
  return (
    <div
      className="factors"
      role="region"
      aria-label="Летучесть и вязкость"
      aria-roledescription="Карусель"
    >
      <div
        ref={track}
        className="factorTrack"
        tabIndex={0}
        onScroll={(e) =>
          setIndex(
            Math.round(
              e.currentTarget.scrollLeft / e.currentTarget.clientWidth,
            ),
          )
        }
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            go(e.key === "ArrowLeft" ? 0 : 1);
          }
        }}
      >
        <div>
          <Diffuser flow={false} />
          <h3>Давление насыщенного пара</h3>
          <p>
            При одной температуре давление пара выше у более летучей основы.
            Расход зависит ещё и от состава смеси, обдува и площади палочек.
            Удвоение давления не означает удвоения расхода.
          </p>
        </div>
        <div>
          <Diffuser flow />
          <h3>Вязкость и подъём жидкости</h3>
          <p>
            При одинаковом смачивании и поверхностном натяжении менее вязкая
            смесь быстрее поднимается по тем же палочкам. Если концы сухие,
            сравните две основы на одинаковых палочках.
          </p>
        </div>
      </div>
      <div className="factorControls">
        <button
          type="button"
          aria-label="Предыдущий слайд"
          onClick={() => go(1 - index)}
        >
          <ChevronLeft />
        </button>
        <span aria-live="polite">{index + 1} / 2</span>
        <button
          type="button"
          aria-label="Следующий слайд"
          onClick={() => go(1 - index)}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
