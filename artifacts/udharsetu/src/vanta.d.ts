declare module "vanta/dist/vanta.waves.min" {
  import type * as THREE from "three";
  interface WavesOptions {
    el: HTMLElement | string;
    THREE?: typeof THREE;
    mouseControls?: boolean;
    touchControls?: boolean;
    gyroControls?: boolean;
    minHeight?: number;
    minWidth?: number;
    scale?: number;
    scaleMobile?: number;
    color?: number;
    backgroundColor?: number;
    shininess?: number;
    waveHeight?: number;
    waveSpeed?: number;
    zoom?: number;
    [key: string]: any;
  }
  function WAVES(options: WavesOptions): { destroy(): void };
  export default WAVES;
}
