const positions = {
  description: "0 0", pyramid: "33.333% 0", impression: "66.667% 0", blends: "100% 0",
  ratings: "0 100%", doses: "33.333% 100%", documents: "66.667% 100%", basket: "100% 100%",
};

export function OilIcon({ name }: { name: keyof typeof positions }) {
  return <i className="oilIcon" aria-hidden="true" style={{ backgroundPosition: positions[name] }} />;
}
