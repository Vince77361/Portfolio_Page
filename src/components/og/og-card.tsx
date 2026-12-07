// Shared 1200×630 share-preview layout for next/og ImageResponse.
// Latin text only: the default OG font has no Hangul glyphs.
export const OG_SIZE = { width: 1200, height: 630 };

// Perspective-free neon grid lines (Satori supports plain absolutely-positioned boxes).
const GRID_X = Array.from({ length: 16 }, (_, i) => i * 80);
const GRID_Y = Array.from({ length: 9 }, (_, i) => i * 80);

export default function OgCard({
  eyebrow,
  title,
  subtitle,
  tags,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  tags: string[];
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundColor: "#07061a",
        backgroundImage:
          "radial-gradient(circle at 85% 15%, rgba(164,61,255,0.45), transparent 55%), radial-gradient(circle at 5% 95%, rgba(43,102,255,0.4), transparent 55%)",
        color: "#f1f0ff",
        fontFamily: "sans-serif",
      }}
    >
      {GRID_X.map((x) => (
        <div
          key={`x${x}`}
          style={{ position: "absolute", left: x, top: 0, width: 1, height: 630, background: "rgba(120,100,255,0.12)" }}
        />
      ))}
      {GRID_Y.map((y) => (
        <div
          key={`y${y}`}
          style={{ position: "absolute", left: 0, top: y, width: 1200, height: 1, background: "rgba(120,100,255,0.12)" }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 6,
          background: "linear-gradient(90deg, #b866ff, #5ee7ff, #2b66ff)",
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          width: "100%",
        }}
      >
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, color: "#5ee7ff" }}>
          {eyebrow}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 120, fontWeight: 800, letterSpacing: -4, lineHeight: 1, textShadow: "-4px 0 #2b66ff, 4px 0 #b866ff" }}>
            {title}
          </div>
          <div style={{ marginTop: 24, fontSize: 38, color: "#c98fff" }}>{subtitle}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", maxWidth: 820 }}>
            {tags.map((tag) => (
              <div
                key={tag}
                style={{
                  display: "flex",
                  padding: "8px 18px",
                  border: "1px solid rgba(94,231,255,0.5)",
                  fontSize: 22,
                  color: "#b5ceff",
                }}
              >
                {tag}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#8a85c8" }}>vincedev.kr</div>
        </div>
      </div>
    </div>
  );
}
