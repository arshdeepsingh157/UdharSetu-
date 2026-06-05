import React, { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

export function Background3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let width = window.innerWidth;
    let height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };
    window.addEventListener("resize", resize);

    // 3D Particles
    const numParticles = 100;
    const particles: any[] = [];
    for (let i = 0; i < numParticles; i++) {
      particles.push({
        x: (Math.random() - 0.5) * 2000,
        y: (Math.random() - 0.5) * 2000,
        z: Math.random() * 2000,
      });
    }

    let angleX = 0;
    let angleY = 0;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const fov = 300;

      // Colors based on theme
      const isDark = theme === "dark";
      const dotColor = isDark ? "rgba(255, 255, 255, 0.4)" : "rgba(0, 0, 0, 0.15)";
      const lineColor = isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.04)";

      angleY += 0.001;
      angleX += 0.0005;

      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);

      const projected = particles.map((p) => {
        // Rotation Y
        let x1 = p.x * cosY - p.z * sinY;
        let z1 = p.z * cosY + p.x * sinY;

        // Rotation X
        let y1 = p.y * cosX - z1 * sinX;
        let z2 = z1 * cosX + p.y * sinX;

        // Projection
        return {
          x: x1,
          y: y1,
          z: z2,
        };
      });

      // Sort by Z for proper drawing order (painter's algorithm)
      // projected.sort((a, b) => b.z - a.z);

      ctx.fillStyle = dotColor;
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i];
        if (p.z < -fov) continue;

        const scale = fov / (fov + p.z);
        const x2d = px2d(p.x, scale, cx);
        const y2d = py2d(p.y, scale, cy);

        // draw connections
        ctx.beginPath();
        ctx.strokeStyle = lineColor;
        for (let j = i + 1; j < projected.length; j++) {
          const p2 = projected[j];
          const dist = Math.sqrt(Math.pow(p.x - p2.x, 2) + Math.pow(p.y - p2.y, 2) + Math.pow(p.z - p2.z, 2));
           if (dist < 400 && p2.z >= -fov) {
            const scale2 = fov / (fov + p2.z);
            ctx.moveTo(x2d, y2d);
            ctx.lineTo(px2d(p2.x, scale2, cx), py2d(p2.y, scale2, cy));
          }
        }
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x2d, y2d, Math.max(0.5, 3 * scale), 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        zIndex: -1,
        pointerEvents: "none"
      }}
    />
  );
}

function px2d(x: number, scale: number, cx: number) {
  return (x * scale) + cx;
}
function py2d(y: number, scale: number, cy: number) {
  return (y * scale) + cy;
}
