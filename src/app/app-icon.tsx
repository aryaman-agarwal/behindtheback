/** The app icon: a jar with three layers, drawn so it also survives a maskable crop. */
export function AppIcon({ size }: { size: number }) {
  const u = size / 100;
  const layer = (height: number, color: string) => <div style={{ display: "flex", height: height * u, background: color }} />;
  return (
    <div style={{ display: "flex", width: size, height: size, background: "#0b0b0d", alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          width: 40 * u,
          height: 56 * u,
          border: `${2.5 * u}px solid rgba(255,255,255,0.8)`,
          borderRadius: `${4 * u}px ${4 * u}px ${9 * u}px ${9 * u}px`,
          overflow: "hidden",
        }}
      >
        {layer(14, "#f5f2ea")}
        {layer(12, "#d8a41f")}
        {layer(22, "#a97a4a")}
      </div>
    </div>
  );
}
