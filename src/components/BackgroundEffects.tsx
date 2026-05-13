
import { useCallback } from 'react';
import Particles from "react-tsparticles";
import { loadSlim } from "tsparticles-slim";
import type { Engine } from "tsparticles-engine";

const BackgroundEffects = () => {
  const particlesInit = useCallback(async (engine: Engine) => {
    await loadSlim(engine);
  }, []);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none bg-dark">
      {/* Dynamic Gradients */}
      <div className="bg-glow-accent top-[-10%] left-[-10%] animate-pulse-slow opacity-30" />
      <div className="bg-glow-accent bottom-[-10%] right-[-10%] animate-pulse-slow opacity-30 delay-1500" />
      <div className="bg-glow-accent top-[40%] left-[30%] opacity-20 w-[30vw] h-[30vw]" />

      {/* Particles */}
      <Particles
        id="tsparticles"
        init={particlesInit}
        options={{
          fullScreen: { enable: true, zIndex: -1 },
          background: { color: "transparent" },
          fpsLimit: 60,
          interactivity: {
            events: {
              onHover: { enable: true, mode: "grab" },
              resize: true,
            },
            modes: {
              grab: { distance: 140, links: { opacity: 0.5 } },
            },
          },
          particles: {
            color: { value: "#00ff41" },
            links: {
              color: "#00ff41",
              distance: 150,
              enable: true,
              opacity: 0.2,
              width: 1.5,
            },
            move: {
              direction: "none",
              enable: true,
              outModes: { default: "out" },
              random: true,
              speed: 1.5,
              straight: false,
            },
            number: {
              density: { enable: true, area: 800 },
              value: 100,
            },
            opacity: { 
              value: { min: 0.1, max: 0.5 },
              animation: {
                enable: true,
                speed: 1,
                minimumValue: 0.1,
              }
            },
            shape: { type: ["circle", "triangle"] },
            size: { value: { min: 1, max: 4 } },
          },
          detectRetina: true,
        }}
        className="absolute inset-0 h-full w-full"
      />

      {/* Scanline overlay */}
      <div className="scanline" />
    </div>
  );
};

export default BackgroundEffects;
