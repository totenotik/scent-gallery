import Image from "next/image";
import type { Material } from "../materials";
import { Motion } from "./Motion";
import "./motion.css";
import preview1 from "./previews/1.avif";
import preview2 from "./previews/2.avif";
import preview3 from "./previews/3.avif";
import preview4 from "./previews/4.avif";
import preview5 from "./previews/5.avif";
import preview6 from "./previews/6.avif";

const previews = [preview1, preview2, preview3, preview4, preview5, preview6];
const layers = {
  1: (
    <svg
      viewBox="0 0 646 808"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path
        className="line"
        pathLength="1"
        d="M310 237 C275 185 360 172 312 103"
        stroke="#fff5df"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <circle
        className="shine"
        cx="312"
        cy="253"
        r="49"
        fill="#ffcc5d"
        style={{ filter: "blur(16px)", mixBlendMode: "screen" }}
      />
      <circle
        cx="240"
        cy="208"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.0s" }}
      />
      <circle
        cx="307"
        cy="301"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.16s" }}
      />
      <circle
        cx="374"
        cy="263"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.32s" }}
      />
      <circle
        cx="296"
        cy="225"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.48s" }}
      />
      <circle
        cx="363"
        cy="318"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.64s" }}
      />
      <circle
        cx="285"
        cy="280"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.8s" }}
      />
      <circle
        cx="352"
        cy="242"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.96s" }}
      />
    </svg>
  ),
  2: (
    <svg
      viewBox="0 0 646 808"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path
        className="line"
        pathLength="1"
        d="M64 388 Q222 290 332 293 T570 145"
        stroke="#fff5df"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <circle
        cx="265"
        cy="101"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.0s" }}
      />
      <circle
        cx="332"
        cy="194"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.16s" }}
      />
      <circle
        cx="399"
        cy="156"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.32s" }}
      />
      <circle
        cx="321"
        cy="118"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.48s" }}
      />
      <circle
        cx="388"
        cy="211"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.64s" }}
      />
      <circle
        cx="310"
        cy="173"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.8s" }}
      />
      <circle
        cx="377"
        cy="135"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.96s" }}
      />
    </svg>
  ),
  3: (
    <svg
      viewBox="0 0 646 808"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path
        className="line"
        pathLength="1"
        d="M97 565 Q330 610 548 560"
        stroke="#fff5df"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path
        className="drop"
        d="M330 213 Q315 238 330 239 Q345 238 330 213Z"
        fill="#fad697"
        stroke="white"
        strokeWidth="2"
      />
    </svg>
  ),
  4: (
    <svg
      viewBox="0 0 646 808"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path
        className="line"
        pathLength="1"
        d="M230 104 C170 60 290 40 242 2 M348 184 C288 114 473 95 390 20"
        stroke="#fff5df"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <circle
        cx="250"
        cy="40"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.0s" }}
      />
      <circle
        cx="317"
        cy="133"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.16s" }}
      />
      <circle
        cx="384"
        cy="95"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.32s" }}
      />
      <circle
        cx="306"
        cy="57"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.48s" }}
      />
      <circle
        cx="373"
        cy="150"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.64s" }}
      />
      <circle
        cx="295"
        cy="112"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.8s" }}
      />
      <circle
        cx="362"
        cy="74"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.96s" }}
      />
    </svg>
  ),
  5: (
    <svg
      viewBox="0 0 646 808"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path
        className="line"
        pathLength="1"
        d="M195 155 C182 92 292 69 310 144 S386 225 452 160"
        stroke="#fff5df"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <circle
        cx="210"
        cy="115"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.0s" }}
      />
      <circle
        cx="277"
        cy="208"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.16s" }}
      />
      <circle
        cx="344"
        cy="170"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.32s" }}
      />
      <circle
        cx="266"
        cy="132"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.48s" }}
      />
      <circle
        cx="333"
        cy="225"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.64s" }}
      />
      <circle
        cx="255"
        cy="187"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.8s" }}
      />
      <circle
        cx="322"
        cy="149"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.96s" }}
      />
    </svg>
  ),
  6: (
    <svg
      viewBox="0 0 646 808"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path
        className="line"
        pathLength="1"
        d="M51 531 Q135 435 248 443 M318 370 Q440 396 555 364"
        stroke="#fff5df"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <circle
        cx="422"
        cy="320"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.0s" }}
      />
      <circle
        cx="489"
        cy="413"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.16s" }}
      />
      <circle
        cx="556"
        cy="375"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.32s" }}
      />
      <circle
        cx="478"
        cy="337"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.48s" }}
      />
      <circle
        cx="545"
        cy="430"
        r="3"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.64s" }}
      />
      <circle
        cx="467"
        cy="392"
        r="4"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.8s" }}
      />
      <circle
        cx="534"
        cy="354"
        r="2"
        className="rise"
        fill="#fff6d9"
        style={{ animationDelay: "0.96s" }}
      />
    </svg>
  ),
};
export function Cover({
  item,
  priority = false,
  firstRow = false,
}: {
  item: Material;
  priority?: boolean;
  firstRow?: boolean;
}) {
  const preview = previews[item.id - 1];
  return (
    <Motion>
      <picture>
        {!priority && preview && <source style={{ display: "none" }} type="image/avif" srcSet={preview.src} />}
        <Image
          unoptimized
          src={item.cover}
          placeholder={priority || !preview?.blurDataURL ? "empty" : "blur"}
          blurDataURL={priority ? undefined : preview?.blurDataURL}
          alt={item.coverAlt}
          width={636}
          height={795}
          loading={priority || firstRow ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : firstRow ? "auto" : "low"}
        />
      </picture>
      {layers[item.id]}
    </Motion>
  );
}
